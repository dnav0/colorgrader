/**
 * Grade solver: turns (photo, reference look) into a compact, smooth grade.
 *
 * The grade never copies the reference's colour distribution, because that
 * depends on what is in the picture. It carries over how the reference was
 * graded: contrast and black/white levels, split-toning, saturation, and how each
 * family of colours is rendered. The photo's own exposure and white balance are
 * corrected first, so one look behaves the same on very different photos.
 */
import {
  HUE_SECTORS,
  QUANTILES,
  clamp,
  estimateWhiteBalance,
  lightnessQuantiles,
  makeProxy,
  measureProfile,
  proxyToOklab,
  sampleTint,
  skinWeight,
  smoothstep,
} from "./analysis"
import type { Gains, Pixels, Profile } from "./analysis"
import { lampAmount } from "./glow"

/** Longest side of the image used for measurements */
const ANALYSIS_SIZE = 256

/** Longest side of the base layer and of the picture lamps are looked for in */
export const BASE_SIZE = 384
export const CURVE_SIZE = 1024
export const LUT_SIZE = 33
/** The colour table covers a and b in [-LUT_AB, LUT_AB] */
export const LUT_AB = 0.36

/**
 * Table position (0-1) of an a or b value. Spacing is quadratic, so points are
 * dense around neutral, where skin and other muted colours of dark photos sit.
 */
export const lutPosition = (v: number) =>
  0.5 + 0.5 * Math.sign(v) * Math.sqrt(Math.min(1, Math.abs(v) / LUT_AB))

/** Inverse of lutPosition for grid point `i` */
export const lutValue = (i: number) => {
  const t = (i / (LUT_SIZE - 1) - 0.5) * 2
  return Math.sign(t) * t * t * LUT_AB
}

export interface Grade {
  /** Linear white-balance gains */
  gains: Gains
  /** Tone curve over OKLab lightness 0-1 (exposure and look contrast) */
  curve: Float32Array
  /** Local-contrast multiplier over lightness */
  detail: Float32Array
  /** OKLab -> OKLab colour table, L fastest, then a, then b */
  lut: Float32Array
  /** Darkening towards the corners (0-1) */
  vignette: number
  /** Soft bloom around light sources (0-1) */
  glow: number
  /** Large-scale contrast (0-1) */
  depth: number
  /** Film grain (0-1) */
  grain: number
}

/** Measure the grade carried by a reference image. */
export function measureLook(reference: Pixels): Profile {
  const proxy = makeProxy(reference, ANALYSIS_SIZE)
  return measureProfile(proxyToOklab(proxy, [1, 1, 1]), proxy.width, proxy.height)
}

/**
 * How far a look is deliberately dark, 0-1.
 *
 * For most looks the reference's brightness is just its scene. When most of the
 * frame sits in deep shadow the darkness is the look, and has to transfer.
 */
const lowKeyAmount = (look: Profile) =>
  1 - smoothstep(0.16, 0.4, look.tone[QUANTILES.indexOf(0.5)])

// ----------------------------------------------------------------------------
// Tone
// ----------------------------------------------------------------------------

/** Weight the middle of the frame, where the subject usually is. */
function centreWeights(width: number, height: number): Float32Array {
  const w = new Float32Array(width * height)
  for (let y = 0; y < height; y++) {
    const dy = ((y + 0.5) / height - 0.5) * 2
    for (let x = 0; x < width; x++) {
      const dx = ((x + 0.5) / width - 0.5) * 2
      w[y * width + x] = 0.35 + 0.65 * Math.exp(-1.6 * (dx * dx + dy * dy))
    }
  }
  return w
}

/**
 * Exposure correction as a factor on OKLab lightness.
 *
 * Photos inside a normal brightness band are left alone. Outside it they are
 * moved part of the way in; scenes that look intentionally dark (true highlights
 * alongside deep shadows) or bright (snow, high-key) move less.
 */
function exposureFactor(lab: Float32Array, weights: Float32Array): number {
  const at = (tone: Float32Array, p: number) => tone[QUANTILES.indexOf(p)]
  const highlights = at(lightnessQuantiles(lab), 0.98)
  const lowKey = smoothstep(0.62, 0.85, highlights)

  // With real highlights in the frame, black areas are background, not a sign
  // of underexposure: judge the exposure by what is lit
  const lit = weights.map(
    (w, i) => w * (1 - 0.92 * lowKey * (1 - smoothstep(0.14, 0.34, lab[i * 3])))
  ) as Float32Array
  const tone = lightnessQuantiles(lab, lit)
  const key = 0.25 * at(tone, 0.3) + 0.5 * at(tone, 0.5) + 0.25 * at(tone, 0.7)

  const LOW = 0.54
  const HIGH = 0.76
  if (key < LOW) {
    const amount = 0.75 - 0.3 * lowKey
    return clamp(1 + amount * (LOW / Math.max(0.12, key) - 1), 1, 1.55)
  }
  if (key > HIGH) return clamp(1 + 0.5 * (HIGH / key - 1), 0.88, 1)
  return 1
}

/** Apply an exposure factor; black and white stay where they are. */
function expose(L: number, factor: number): number {
  if (factor <= 1) return L * (factor + (1 - factor) * smoothstep(0.7, 1, L))
  // Highlight shoulder, plus a toe so that lifting does not grey the blacks
  const lifted = (L * factor) / (1 + (factor - 1) * Math.pow(L, 2.2))
  const toe = smoothstep(0, 0.3, L)
  return L + (lifted - L) * toe
}

/**
 * Extra lift for the darker midtones of high-contrast scenes, such as a face
 * against a bright sky.
 */
function backlightLift(tone: Float32Array): number {
  const spread = tone[QUANTILES.indexOf(0.9)] - tone[QUANTILES.indexOf(0.2)]
  return 0.06 * smoothstep(0.42, 0.7, spread)
}

/**
 * Curve offsets towards the reference tonality, limited so that the look's
 * contrast and black/white levels transfer but its scene brightness does not.
 */
function lookOffset(
  photo: Float32Array,
  look: Float32Array,
  moody: number,
  designed: boolean
): (L: number) => number {
  const offsets = QUANTILES.map((p, i) => {
    const d = look[i] - photo[i]
    const ends = Math.abs(p - 0.5) * 2
    const limit =
      (d < 0
        ? 0.085 - 0.06 * (p > 0.5 ? ends : 0) // keep whites bright
        : 0.07 + 0.01 * ends) * (designed ? 1.5 : 1)
    const limited = limit * Math.tanh(((designed ? 0.8 : 0.62) * d) / limit)
    return d < 0 ? limited + (0.82 * d - limited) * moody : limited
  })
  return (L) => {
    let sw = 1e-6
    let s = 0
    for (let i = 0; i < offsets.length; i++) {
      const d = (L - photo[i]) / 0.09
      const w = Math.exp(-0.5 * d * d)
      sw += w
      s += w * offsets[i]
    }
    // Outside the photo's range, hold the nearest end
    if (sw < 1e-3) return L < photo[0] ? offsets[0] : offsets[offsets.length - 1]
    return s / sw
  }
}

function buildCurve(
  exposure: number,
  photo: Float32Array,
  look: Float32Array,
  moody: number,
  designed: boolean
) {
  const exposed = photo.map((L) => expose(L, exposure)) as Float32Array
  const offset = lookOffset(exposed, look, moody, designed)
  const lift = backlightLift(exposed) * (1 - moody)
  const curve = new Float32Array(CURVE_SIZE)
  for (let i = 0; i < CURVE_SIZE; i++) {
    const L = expose(i / (CURVE_SIZE - 1), exposure)
    const d = offset(L)
    // Black stays anchored (a slight matte lift at most) and white stays white
    const guard =
      d > 0
        ? (0.25 + 0.75 * smoothstep(0, 0.4, L)) * (1 - smoothstep(0.8, 1, L))
        : smoothstep(0, 0.25, L) *
          (1 - 0.75 * (1 - moody) * smoothstep(0.75, 0.97, L)) *
          (1 - moody * smoothstep(0.88, 1, L))
    const shadows = lift * smoothstep(0.12, 0.34, L) * (1 - smoothstep(0.4, 0.72, L))
    curve[i] = L + d * guard + shadows
  }
  // Keep the slope in a range that neither posterises nor flattens
  const step = 1 / (CURVE_SIZE - 1)
  const mid = CURVE_SIZE >> 1
  const limited = new Float32Array(CURVE_SIZE)
  limited[mid] = curve[mid]
  const slope = (i: number) => {
    const cap = Math.max(1.6 + 2.4 * moody, exposure * 1.35)
    return clamp((curve[i] - curve[i - 1]) / step, 0.4 - 0.15 * moody, cap) * step
  }
  for (let i = mid + 1; i < CURVE_SIZE; i++) limited[i] = limited[i - 1] + slope(i)
  for (let i = mid; i > 0; i--) limited[i - 1] = limited[i] - slope(i)

  // Lights stay lights, however dark the rest of the frame gets
  const dim = Math.max(0, curve[CURVE_SIZE - 1] - limited[CURVE_SIZE - 1])
  for (let i = 0; i < CURVE_SIZE; i++) limited[i] += dim * Math.pow(i * step, 9)

  const detail = new Float32Array(CURVE_SIZE)
  for (let i = 0; i < CURVE_SIZE; i++) {
    limited[i] = clamp(limited[i], 0, 1)
    const lo = Math.max(0, i - 8)
    const hi = Math.min(CURVE_SIZE - 1, i + 8)
    const g = (limited[hi] - limited[lo]) / ((hi - lo) * step)
    // Texture follows brightness as well as slope, so darkened areas don't turn
    // crunchy, and deep shadows are never amplified
    const cap = 1 + 0.2 * smoothstep(0.15, 0.45, limited[i])
    const ratio = limited[i] / Math.max(0.02, i * step)
    detail[i] = clamp(Math.sqrt(Math.max(0, g * ratio)), 0.25, cap)
  }
  return { curve: limited, detail }
}

// ----------------------------------------------------------------------------
// Colour
// ----------------------------------------------------------------------------

/** Hue of healthy skin, shared closely by all skin tones */
const SKIN_HUE = (52 * Math.PI) / 180
const SKIN_AXIS = [Math.cos(SKIN_HUE), Math.sin(SKIN_HUE)]

interface SectorShift {
  hue: number
  gain: number
  lift: number
}

/** Match like with like: sky to sky, foliage to foliage. */
function sectorShifts(photo: Profile, look: Profile): SectorShift[] {
  return look.sectors.map((r, k) => {
    const s = photo.sectors[k]
    // Needs evidence in the look; the photo only has to contain the colour
    const w = smoothstep(0.004, 0.05, r.mass) * smoothstep(0, 0.01, s.mass)
    if (w === 0) return { hue: 0, gain: 1, lift: 0 }
    return {
      hue: clamp(0.7 * (r.hue - s.hue), -0.3, 0.3) * w,
      gain: Math.pow(clamp(r.chroma / Math.max(0.02, s.chroma), 0.5, 2), 0.4 * w),
      lift: clamp(0.3 * (r.lightness - s.lightness), -0.05, 0.03) * w,
    }
  })
}

/** `photo` is measured after its tone curve, on equal terms with the look */
function buildLut(photo: Profile, look: Profile, moody: number): Float32Array {
  const N = LUT_SIZE
  const lut = new Float32Array(N * N * N * 3)
  const shifts = sectorShifts(photo, look)

  const ratio = clamp(look.chroma / Math.max(0.012, photo.chroma), 0.15, 3)
  const saturation = clamp(Math.pow(ratio, ratio < 1 ? 0.6 : 0.45), 0.35, 1.45)
  const shapes = look.design?.colours
  // Next to real greens, bright yellow is sunlit leaves rather than evening light
  const [yellows, greens] = [photo.sectors[3], photo.sectors[4]]
  const foliage = smoothstep(
    0.02,
    0.08,
    greens.mass + (yellows.hue > -0.09 ? yellows.mass : 0)
  )
  // In a close portrait, pinks are flushed skin and lips rather than a sunset
  const portrait = smoothstep(0.05, 0.16, photo.skin.mass)

  // The look's tint is indexed from its own black to its own white, so place
  // that range on the photo's black and white
  const black = photo.tone[1]
  const range = Math.max(0.25, photo.tone[photo.tone.length - 2] - black)

  // A dark look is about how the person stands out from the room, so match
  // skin with skin when both pictures have some
  const bothSkin =
    moody * smoothstep(0.004, 0.02, look.skin.mass) * smoothstep(0.004, 0.02, photo.skin.mass)
  const skinGain = clamp(look.skin.saturation / photo.skin.saturation || 1, 0.8, 1.8)
  const skinLight = clamp(look.skin.lightness / photo.skin.lightness || 1, 1, 1.45)
  // Designed looks deepen the picture; keep faces from sinking with it
  const spotlight =
    0.25 * moody * (1 - bothSkin) +
    (skinLight - 1) * bothSkin +
    (look.design ? 0.14 * (1 - moody) : 0)

  const TINT_LIMIT = 0.066
  // Designed looks build on the colour of the scene's light, so they keep it
  const CAST_LIMIT = shapes ? 0.022 * (0.35 + 0.65 * moody) : 0.022
  for (let k = 0; k < N; k++) {
    const b = lutValue(k)
    for (let j = 0; j < N; j++) {
      const a = lutValue(j)
      const c = Math.hypot(a, b)
      let h = Math.atan2(b, a)
      if (h < 0) h += 2 * Math.PI

      // Blend neighbouring hue families
      const x = (h / (2 * Math.PI)) * HUE_SECTORS
      const k0 = Math.floor(x) % HUE_SECTORS
      const f = smoothstep(0, 1, x - Math.floor(x))
      const s0 = shifts[k0]
      const s1 = shifts[(k0 + 1) % HUE_SECTORS]
      const vivid = smoothstep(0, 0.09, c)
      let hueShift = (s0.hue * (1 - f) + s1.hue * f) * vivid
      const hueGain = 1 + (s0.gain * (1 - f) + s1.gain * f - 1) * vivid
      let hueLift = (s0.lift * (1 - f) + s1.lift * f) * smoothstep(0.02, 0.14, c)
      let rich = 1
      let cap = 1
      if (shapes) {
        const p0 = shapes[k0]
        const p1 = shapes[(k0 + 1) % HUE_SECTORS]
        hueShift = (p0.turn * (1 - f) + p1.turn * f) * vivid
        hueLift = -(p0.deepen * (1 - f) + p1.deepen * f) * smoothstep(0.015, 0.13, c)
        rich = p0.rich * (1 - f) + p1.rich * f
        cap = p0.cap * (1 - f) + p1.cap * f
      }
      // Faint colours gain most; anything already colourful needs less help. The
      // very faintest are left alone, so greys stay grey.
      const faint = smoothstep(0.004, 0.02, c) * (1 - smoothstep(0.035, 0.1, c))

      // Signal yellow, as on shirts, taxis and signs: bright and far more vivid than
      // any leaf, though its hue is close to green
      const signalYellow = look.design
        ? smoothstep(0.11, 0.16, c) *
          smoothstep(1.26, 1.48, h) *
          (1 - smoothstep(1.95, 2.13, h))
        : 0
      const yellowness = look.design ? Math.max(0, 1 - Math.abs(h - Math.PI / 2) / (Math.PI / 6)) : 0

      for (let i = 0; i < N; i++) {
        const L = i / (N - 1)
        const skin = skinWeight(L, a, b)

        // Saturation. Boosts act like vibrance: already vivid colours get less.
        let gain = Math.min(1.5, saturation * hueGain)
        if (look.design) {
          // The faint colours worth lifting are in the light: skies at dusk, not
          // the shade of a dark shirt
          const mood = look.design.mood * faint * smoothstep(0.4, 0.7, L)
          const pinkness = smoothstep(0.55, 0.9, Math.cos(h + 0.17))
          const boost = rich * (1 + mood)
          const calm = 1 - portrait * pinkness
          const full = c * (boost > 1 ? 1 + (boost - 1) * calm : boost)
          const knee = 0.6 * cap
          const held =
            full <= knee ? full : knee + (cap - knee) * Math.tanh((full - knee) / (cap - knee))
          gain = c > 1e-5 ? held / c : 1
          gain += (1 - gain) * 0.85 * signalYellow * smoothstep(0.55, 0.7, L)
        }
        if (gain > 1 && !shapes) gain = 1 + (gain - 1) * (1 - 0.75 * smoothstep(0.08, 0.24, c))
        const own = L > 0.02 ? c / L : 0
        if (gain < 1) {
          // Dark looks mute the room but keep vivid accents as eye-catchers
          gain += (1 - gain) * moody * smoothstep(0.14, 0.32, own)
        }
        const skinRange = look.design ? clamp(gain, 0.92, 1.07) : clamp(gain, 0.74, 1.04)
        let skinBase = skinRange * (1 - bothSkin) + skinGain * bothSkin
        if (own > 0) {
          // Skin washed out by glare is brought up to the look's own richness
          const short = Math.max(0, look.skin.saturation / own - skinBase)
          skinBase += Math.min(1, 0.8 * short) * bothSkin * smoothstep(0.03, 0.075, own)
        }
        gain = gain * (1 - skin) + skinBase * skin
        // Deep shadows lose colour, as they do on film; this also hides noise
        gain *= 1 - 0.65 * (1 - smoothstep(0.03, 0.26, L)) * (1 - 0.7 * skin)

        // Skin keeps its hue, and stray reds and yellows ease towards healthy
        let shift = hueShift
        if (look.design && yellowness > 0) {
          const { light, shade } = look.design.yellow
          const sun = smoothstep(0.64, 0.82, L) * (1 - foliage)
          shift += (shade + (light - shade) * sun) * yellowness * vivid
          shift *= 1 - signalYellow * smoothstep(0.55, 0.7, L)
        }
        const turn =
          shift * (1 - 0.9 * skin) + 0.3 * (SKIN_HUE - Math.atan2(b, a)) * skin
        const cos = Math.cos(turn) * gain
        const sin = Math.sin(turn) * gain
        let na = a * cos - b * sin
        let nb = a * sin + b * cos

        // Split-toning
        const t = (L - black) / range
        let ta = sampleTint(look.tint, t, 0)
        let tb = sampleTint(look.tint, t, 1)
        const m = Math.hypot(ta, tb)
        if (m > 1e-5) {
          // Real blacks and whites carry little tint
          const window = smoothstep(0.04, 0.42, L) * (1 - 0.8 * smoothstep(0.84, 1, L))
          // A tint opposing a vivid colour muddies it, so it backs off there
          const opposing = c > 1e-4 ? Math.max(0, -(ta * a + tb * b) / (m * c)) : 0
          const crossing = c > 1e-4 ? Math.abs(ta * b - tb * a) / (m * c) : 0
          const strength = TINT_LIMIT * Math.tanh((0.95 * m) / TINT_LIMIT)
          // The stronger the tint, the more gradually it lets go: a quick change
          // would tear soft gradients such as clouds into patches
          const respect =
            1 - (0.8 * opposing + 0.35 * crossing) * smoothstep(0, 0.02 + 3.2 * strength, c)
          const scale = (strength / m) * window * respect
          ta *= scale
          tb *= scale
          if (skin > 0) {
            // Skin accepts warmth; tints across the skin axis turn it sickly
            const along = ta * SKIN_AXIS[0] + tb * SKIN_AXIS[1]
            const keepA = Math.max(0, along) * SKIN_AXIS[0]
            const keepB = Math.max(0, along) * SKIN_AXIS[1]
            // Dark skin tones hold less colour in absolute terms, so the same
            // tint would overpower them
            const room = Math.min(1, L / 0.65)
            const sa = (keepA * 0.75 + (ta - keepA) * 0.4 * room) * room
            const sb = (keepB * 0.75 + (tb - keepB) * 0.4 * room) * room
            ta += (sa - ta) * skin
            tb += (sb - tb) * skin
          }
          na += ta
          nb += tb
        }

        // Colour cast that white balance left in the photo's neutrals: replace
        // it with the look's tint instead of stacking one on the other
        const ra = sampleTint(photo.tint, t, 0)
        const rb = sampleTint(photo.tint, t, 1)
        const rm = Math.hypot(ra, rb)
        if (rm > 1e-5) {
          // Leave most of a blue cast: it is the colour of dusk and shade
          const cool = 1 - 0.7 * (1 - moody) * smoothstep(0, 0.02, -rb)
          const neutral = (1 - smoothstep(0.045, 0.12, c)) * cool
          const scale =
            ((CAST_LIMIT * Math.tanh((0.6 * rm) / CAST_LIMIT)) / rm) *
            neutral *
            smoothstep(0.04, 0.42, L) *
            (1 - 0.6 * skin)
          na -= ra * scale
          nb -= rb * scale
        }

        // Whatever the look does, skin keeps most of its warmth: grey skin reads
        // as ill, especially on pale faces that have little colour to lose
        if (skin > 0) {
          const warmth = na * SKIN_AXIS[0] + nb * SKIN_AXIS[1]
          const floor = 0.7 * (a * SKIN_AXIS[0] + b * SKIN_AXIS[1])
          const missing = Math.max(0, floor - warmth) * skin
          na += missing * SKIN_AXIS[0]
          nb += missing * SKIN_AXIS[1]
        }

        if (look.design?.mono) {
          na = sampleTint(look.tint, t, 0)
          nb = sampleTint(look.tint, t, 1)
        }

        // Added colour gets denser, not brighter (subtractive, like dye)
        const added = look.design?.mono ? 0 : Math.max(0, Math.hypot(na, nb) - c)
        const o = (i + N * (j + N * k)) * 3
        // The person stays lit while the picture around them deepens
        const lit = 1 + spotlight * skin * (1 - smoothstep(0.45, 0.75, L))
        lut[o] = clamp(
          L * lit + hueLift * (1 - skin) - 0.22 * added * smoothstep(0.1, 0.5, L),
          0,
          1
        )
        lut[o + 1] = na
        lut[o + 2] = nb
      }
    }
  }
  return lut
}

// ----------------------------------------------------------------------------
// Entry point
// ----------------------------------------------------------------------------

/** Solve the grade that gives `photo` the character of `look`. */
export function solveGrade(photo: Pixels, look: Profile): Grade {
  const proxy = makeProxy(photo, ANALYSIS_SIZE)
  const { width, height } = proxy
  const moody = lowKeyAmount(look)
  const gains = estimateWhiteBalance(proxy, 1 - moody, look.design ? 0.75 * (1 - moody) : 0)
  const lab = proxyToOklab(proxy, gains)

  // Brightening a photo only to darken it again would just add noise
  const needed = exposureFactor(lab, centreWeights(width, height))
  const exposure = needed > 1 ? 1 + (needed - 1) * (1 - moody) : needed
  const { curve, detail } = buildCurve(
    exposure,
    lightnessQuantiles(lab),
    look.tone,
    moody,
    look.design !== undefined
  )

  for (let i = 0; i < lab.length; i += 3) {
    const L = lab[i]
    const k = curve[Math.round(clamp(L, 0, 1) * (CURVE_SIZE - 1))] / Math.max(0.02, L)
    lab[i] = L * k
    lab[i + 1] *= k
    lab[i + 2] *= k
  }
  const toned = measureProfile(lab, width, height, true)
  return {
    gains,
    curve,
    detail,
    lut: buildLut(toned, look, moody),
    vignette:
      look.design?.vignette ?? 0.85 * moody * Math.max(0, look.falloff - toned.falloff),
    glow: look.design?.glow
      ? look.design.glow * lampAmount(makeProxy(photo, BASE_SIZE), gains)
      : 0,
    depth: look.design?.depth ?? 0,
    grain: 0,
  }
}

/**
 * One grade for a whole clip, from grades solved on several of its frames.
 *
 * Using a single grade means the colour cannot flicker, and averaging keeps one
 * unusual frame from deciding how everything looks.
 */
export function averageGrades(grades: Grade[]): Grade {
  const n = grades.length
  if (n === 0) throw new Error("No grades to average")
  const mean = (pick: (g: Grade) => number) => grades.reduce((sum, g) => sum + pick(g), 0) / n
  const meanArray = (pick: (g: Grade) => Float32Array) =>
    pick(grades[0]).map((_, i) => mean((g) => pick(g)[i]))
  return {
    gains: [mean((g) => g.gains[0]), mean((g) => g.gains[1]), mean((g) => g.gains[2])],
    curve: meanArray((g) => g.curve),
    detail: meanArray((g) => g.detail),
    lut: meanArray((g) => g.lut),
    vignette: mean((g) => g.vignette),
    glow: mean((g) => g.glow),
    depth: mean((g) => g.depth),
    grain: mean((g) => g.grain),
  }
}
