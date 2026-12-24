/**
 * Image analysis: everything the grade needs to know about a photo, measured on
 * a small linear-light proxy so the cost does not depend on resolution.
 */
import { SRGB_TO_LINEAR, linearToOklab } from "./oklab"

export interface Pixels {
  /** RGBA, 8 bits per channel, sRGB */
  data: Uint8ClampedArray
  width: number
  height: number
}

/** Downsampled image, interleaved linear-light RGB */
export interface Proxy {
  rgb: Float32Array
  width: number
  height: number
}

export const clamp = (x: number, lo: number, hi: number) =>
  x < lo ? lo : x > hi ? hi : x

export const smoothstep = (lo: number, hi: number, x: number) => {
  const t = clamp((x - lo) / (hi - lo), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Area-averaged downsample in linear light. */
export function makeProxy(image: Pixels, maxDim: number): Proxy {
  const { data, width, height } = image
  const scale = Math.min(1, maxDim / Math.max(width, height))
  const w = Math.max(1, Math.round(width * scale))
  const h = Math.max(1, Math.round(height * scale))
  const rgb = new Float32Array(w * h * 3)
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor((y * height) / h)
    const y1 = Math.max(y0 + 1, Math.floor(((y + 1) * height) / h))
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor((x * width) / w)
      const x1 = Math.max(x0 + 1, Math.floor(((x + 1) * width) / w))
      let r = 0
      let g = 0
      let b = 0
      for (let yy = y0; yy < y1; yy++) {
        for (let i = (yy * width + x0) * 4, e = (yy * width + x1) * 4; i < e; i += 4) {
          r += SRGB_TO_LINEAR[data[i]]
          g += SRGB_TO_LINEAR[data[i + 1]]
          b += SRGB_TO_LINEAR[data[i + 2]]
        }
      }
      const n = 1 / ((y1 - y0) * (x1 - x0))
      const o = (y * w + x) * 3
      rgb[o] = r * n
      rgb[o + 1] = g * n
      rgb[o + 2] = b * n
    }
  }
  return { rgb, width: w, height: h }
}

// ----------------------------------------------------------------------------
// White balance
// ----------------------------------------------------------------------------

/** Per-channel linear gains */
export type Gains = [number, number, number]

/**
 * Direction of the daylight-to-tungsten axis in (ln R/G, ln B/G). Real light
 * sources sit close to it; green/magenta error is the smaller, orthogonal part.
 */
const WARM: [number, number] = [0.514, -0.857]
const TINT: [number, number] = [0.857, 0.514]

/**
 * Estimate the colour cast of the light and return gains that partly remove it.
 *
 * Two independent estimators are combined: bright surfaces (Shades of Grey) and
 * edges (Grey Edge). When they disagree, the colour belongs to the scene rather
 * than the light, so the correction backs off. It is always partial: removing a
 * cast completely makes candlelight and sunsets look clinical.
 *
 * `keepCool` and `keepWarm` (0-1) are how much to favour the light as it is.
 */
export function estimateWhiteBalance(proxy: Proxy, keepCool = 1, keepWarm = 0): Gains {
  const { rgb, width, height } = proxy
  const P = 5
  const surface = [0, 0, 0]
  const edge = [0, 0, 0]
  let used = 0

  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const i = (y * width + x) * 3
      const hi = Math.max(rgb[i], rgb[i + 1], rgb[i + 2])
      // Clipped pixels have lost their colour; near-black ones are noise
      if (hi > 0.93 || hi < 0.01) continue
      used++
      for (let c = 0; c < 3; c++) {
        const v = rgb[i + c]
        surface[c] += Math.pow(v, P)
        const dx = rgb[i + 3 + c] - v
        const dy = rgb[i + width * 3 + c] - v
        edge[c] += Math.pow(dx * dx + dy * dy, P / 2)
      }
    }
  }
  if (used < 50 || Math.min(...surface, ...edge) <= 0) return [1, 1, 1]

  const s = [Math.log(surface[0] / surface[1]) / P, Math.log(surface[2] / surface[1]) / P]
  const e = [Math.log(edge[0] / edge[1]) / P, Math.log(edge[2] / edge[1]) / P]
  const disagreement = Math.hypot(s[0] - e[0], s[1] - e[1])
  const confidence = Math.exp(-((disagreement / 0.45) ** 2))

  const u = (s[0] + e[0]) / 2
  const v = (s[1] + e[1]) / 2
  let warm = u * WARM[0] + v * WARM[1]
  let tint = u * TINT[0] + v * TINT[1]

  // Ignore casts too small to notice, keep some of the ones that set the mood
  const strength = 0.75 * confidence
  const significant = smoothstep(0.03, 0.16, Math.abs(warm))
  const plausible = 1 / (1 + (Math.abs(warm) / 1.5) ** 4)
  // Blue light is usually shade or dusk, which people like; amber light indoors
  // is usually a mistake. Correct the first only lightly, unless told otherwise.
  if (warm < 0) warm *= 1 - 0.5 * keepCool
  // Mild warmth is sunlight; only strong warmth is indoor lighting
  else warm *= 1 - keepWarm * (1 - smoothstep(0.25, 0.7, warm))
  warm = clamp(warm * strength * significant * plausible, -0.2 - 0.1 * (1 - keepCool), 0.8)
  tint = clamp(tint * strength * 0.6, -0.12, 0.12)

  const r = Math.exp(-(warm * WARM[0] + tint * TINT[0]))
  const b = Math.exp(-(warm * WARM[1] + tint * TINT[1]))
  const n = 1 / (0.2126 * r + 0.7152 + 0.0722 * b)
  return [r * n, n, b * n]
}

/** Proxy in OKLab after white-balance gains */
export function proxyToOklab(proxy: Proxy, [gr, gg, gb]: Gains): Float32Array {
  const { rgb } = proxy
  const lab = new Float32Array(rgb.length)
  for (let i = 0; i < rgb.length; i += 3) {
    linearToOklab(rgb[i] * gr, rgb[i + 1] * gg, rgb[i + 2] * gb, lab, i)
  }
  return lab
}

// ----------------------------------------------------------------------------
// Tone and colour profile
// ----------------------------------------------------------------------------

/** Probabilities at which lightness quantiles are taken */
export const QUANTILES = [
  0.005, 0.02, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95, 0.98, 0.995,
]

export const TINT_ZONES = 9
export const HUE_SECTORS = 12

export interface HueSector {
  /** Share of the image in this hue family (0-1) */
  mass: number
  /** Average offset from the sector centre, radians */
  hue: number
  chroma: number
  lightness: number
}

/** Average rendering of skin-like colours */
export interface SkinTone {
  /** Share of the image (0-1) */
  mass: number
  /** Chroma relative to lightness, which exposure does not change */
  saturation: number
  lightness: number
}

export interface Profile {
  /** Lightness at each of QUANTILES */
  tone: Float32Array
  /** Colour of "neutral" from shadows to highlights: [a, b] per zone */
  tint: Float32Array
  /** Average saturation measured around the tint */
  chroma: number
  sectors: HueSector[]
  skin: SkinTone
  /** How much darker the edges of the frame are than its centre (0-1) */
  falloff: number
  /**
   * Present on looks designed by hand rather than measured from a picture. These
   * shape each family of colours directly instead of matching averages.
   */
  design?: {
    /** One entry per hue sector */
    colours: ColourShape[]
    /** Darkening towards the corners (0-1) */
    vignette: number
    /** Soft bloom around light sources (0-1) */
    glow: number
    /** Extra richness for faint colours such as dusk skies (0-1) */
    mood: number
    /** Large-scale contrast: light areas come forward, shade falls back (0-1) */
    depth: number
    /**
     * Rotation of yellows, in radians. In the light they are sun, sand and lit
     * cloud and join the oranges; lower down they are foliage and join the greens.
     */
    yellow: { light: number; shade: number }
    /** Black and white; colours only decide how light their greys are */
    mono: boolean
  }
}

/** How a designed look renders one family of colours */
export interface ColourShape {
  /** Hue rotation in radians */
  turn: number
  /** Richness multiplier for ordinary colours */
  rich: number
  /** Chroma that vivid colours roll off towards, instead of going neon */
  cap: number
  /** Lightness removed as colour gets stronger; negative makes it luminous */
  deepen: number
}

/** Lightness quantiles of an OKLab image, optionally weighted per pixel. */
export function lightnessQuantiles(
  lab: Float32Array,
  weight?: Float32Array
): Float32Array {
  const BINS = 1024
  const hist = new Float64Array(BINS)
  let total = 0
  for (let i = 0, p = 0; i < lab.length; i += 3, p++) {
    const w = weight ? weight[p] : 1
    hist[Math.min(BINS - 1, Math.max(0, (lab[i] * BINS) | 0))] += w
    total += w
  }
  const out = new Float32Array(QUANTILES.length)
  let acc = 0
  let q = 0
  for (let i = 0; i < BINS && q < out.length; i++) {
    const next = acc + hist[i]
    while (q < out.length && next >= QUANTILES[q] * total) {
      const f = hist[i] > 0 ? (QUANTILES[q] * total - acc) / hist[i] : 0
      out[q++] = (i + f) / BINS
    }
    acc = next
  }
  while (q < out.length) out[q++] = 1
  return out
}

/** Interpolated tint at a lightness normalised to the image's own black/white */
export function sampleTint(tint: Float32Array, t: number, axis: 0 | 1): number {
  const x = clamp(t, 0, 1) * (TINT_ZONES - 1)
  const i = Math.min(TINT_ZONES - 2, x | 0)
  const f = x - i
  return tint[i * 2 + axis] * (1 - f) + tint[(i + 1) * 2 + axis] * f
}

/**
 * Colour that neutral surfaces take on in each tonal zone (the split-toning).
 *
 * A plain average would report "blue" for any photo with a sky in it. Instead a
 * mean-shift search starts at true neutral and climbs to the nearest dense group
 * of colours, so vivid subjects are ignored but an overall wash is not.
 */
function measureTint(
  lab: Float32Array,
  black: number,
  white: number,
  isPhoto: boolean
): Float32Array {
  // In the user's photo only a cast on near-neutral surfaces counts. A big blue
  // sky is a subject, and has to stay available for matching with other skies.
  const SIGMA = isPhoto ? 0.03 : 0.055
  const PRIOR = isPhoto ? 0.2 : 0.04
  const range = Math.max(0.1, white - black)
  const n = lab.length / 3

  const climb = (zone: number | null, startA: number, startB: number, prior: number) => {
    let a = startA
    let b = startB
    for (let iter = 0; iter < 8; iter++) {
      let sw = prior * n
      let sa = startA * sw
      let sb = startB * sw
      for (let i = 0; i < lab.length; i += 3) {
        let w = 1
        if (zone !== null) {
          const d = ((lab[i] - black) / range - zone) / 0.1
          if (d > 3 || d < -3) continue
          w = Math.exp(-0.5 * d * d)
        }
        const da = lab[i + 1] - a
        const db = lab[i + 2] - b
        w *= Math.exp(-(da * da + db * db) / (2 * SIGMA * SIGMA))
        sw += w
        sa += w * lab[i + 1]
        sb += w * lab[i + 2]
      }
      a = sa / sw
      b = sb / sw
    }
    return [a, b]
  }

  const [ga, gb] = climb(null, 0, 0, PRIOR)
  const tint = new Float32Array(TINT_ZONES * 2)
  for (let z = 0; z < TINT_ZONES; z++) {
    // Thinly populated zones fall back to the image-wide tint
    const [a, b] = climb(z / (TINT_ZONES - 1), ga, gb, 0.015)
    // Zones can lock on to different subjects (orange ground, blue sky). Keep
    // each near the overall tint so it cannot flip halfway up a gradient.
    const drift = Math.hypot(a - ga, b - gb)
    const keep = drift > 1e-6 ? (0.035 * Math.tanh(drift / 0.035)) / drift : 1
    tint[z * 2] = ga + (a - ga) * keep
    tint[z * 2 + 1] = gb + (b - gb) * keep
  }
  for (let pass = 0; pass < 2; pass++) {
    const raw = tint.slice()
    for (let z = 0; z < TINT_ZONES; z++) {
      const lo = Math.max(0, z - 1) * 2
      const hi = Math.min(TINT_ZONES - 1, z + 1) * 2
      for (const c of [0, 1]) {
        tint[z * 2 + c] = raw[lo + c] / 4 + raw[z * 2 + c] / 2 + raw[hi + c] / 4
      }
    }
  }
  return tint
}

/**
 * How much a colour looks like human skin (any tone), 0-1.
 *
 * Works on saturation (chroma over lightness) so the answer is the same for a
 * face in the light, in shadow, or in a photo that has been darkened.
 */
export function skinWeight(L: number, a: number, b: number): number {
  if (L < 0.05) return 0
  const s = Math.hypot(a, b) / L
  if (s < 0.013) return 0
  const h = (Math.atan2(b, a) * 180) / Math.PI
  // Flushed skin (nose, cheeks, lips) reaches into pink, but only at modest
  // saturation; anything stronger there is clothing or neon
  const limit = 0.17 + 0.08 * smoothstep(0, 40, h)
  // Bright, pale pink is a dusk sky. Flushed skin is a stronger pink.
  const pink = 26 * smoothstep(0.58, 0.74, L) * (1 - smoothstep(0.06, 0.095, s))
  return (
    smoothstep(-24 + pink, 6 + pink, h) *
    (1 - smoothstep(72, 92, h)) *
    smoothstep(0.013, 0.055, s) *
    (1 - smoothstep(limit, limit + 0.08, s)) *
    smoothstep(0.05, 0.18, L)
  )
}

function measureSkin(lab: Float32Array): SkinTone {
  let mass = 1e-6
  let saturation = 0
  let lightness = 0
  for (let i = 0; i < lab.length; i += 3) {
    const w = skinWeight(lab[i], lab[i + 1], lab[i + 2])
    // Weakly coloured pixels are more likely a tinted wall than a person
    if (w < 0.5) continue
    const s = Math.hypot(lab[i + 1], lab[i + 2]) / lab[i]
    const v = w * smoothstep(0.06, 0.12, s)
    mass += v
    saturation += v * s
    lightness += v * lab[i]
  }
  return {
    mass: mass / (lab.length / 3),
    saturation: saturation / mass,
    lightness: lightness / mass,
  }
}

/** Distance from the centre of the frame: 0 in the middle, 1 in the corners */
export function frameRadius(x: number, y: number, width: number, height: number): number {
  const dx = ((x + 0.5) / width) * 2 - 1
  const dy = ((y + 0.5) / height) * 2 - 1
  return Math.sqrt((dx * dx + dy * dy) / 2)
}

function measureFalloff(lab: Float32Array, width: number, height: number): number {
  let centre = 0
  let centreN = 1e-6
  let edge = 0
  let edgeN = 1e-6
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const r = frameRadius(x, y, width, height)
      const L = lab[(y * width + x) * 3]
      if (r < 0.45) {
        centre += L
        centreN++
      } else if (r > 0.7) {
        edge += L
        edgeN++
      }
    }
  }
  return clamp(1 - edge / edgeN / Math.max(0.02, centre / centreN), 0, 1)
}

/** Measure the tonal and colour character of an OKLab image. */
export function measureProfile(
  lab: Float32Array,
  width: number,
  height: number,
  isPhoto = false
): Profile {
  const tone = lightnessQuantiles(lab)
  const black = tone[1]
  const white = tone[tone.length - 2]
  const tint = measureTint(lab, black, white, isPhoto)
  const range = Math.max(0.1, white - black)

  const mass = new Float64Array(HUE_SECTORS)
  const vx = new Float64Array(HUE_SECTORS)
  const vy = new Float64Array(HUE_SECTORS)
  const sumC = new Float64Array(HUE_SECTORS)
  const sumL = new Float64Array(HUE_SECTORS)
  const step = (2 * Math.PI) / HUE_SECTORS
  let chroma = 0

  for (let i = 0; i < lab.length; i += 3) {
    const t = (lab[i] - black) / range
    const a = lab[i + 1] - sampleTint(tint, t, 0)
    const b = lab[i + 2] - sampleTint(tint, t, 1)
    const c = Math.hypot(a, b)
    chroma += c
    const colourful = smoothstep(0.015, 0.06, c)
    if (colourful === 0) continue
    let h = Math.atan2(b, a) / step
    if (h < 0) h += HUE_SECTORS
    const k0 = Math.floor(h) % HUE_SECTORS
    const f = h - Math.floor(h)
    for (const [k, w0] of [[k0, 1 - f], [(k0 + 1) % HUE_SECTORS, f]]) {
      const w = w0 * colourful
      mass[k] += w
      vx[k] += (w * a) / c
      vy[k] += (w * b) / c
      sumC[k] += w * c
      sumL[k] += w * lab[i]
    }
  }

  const n = lab.length / 3
  const sectors: HueSector[] = []
  for (let k = 0; k < HUE_SECTORS; k++) {
    const m = mass[k]
    if (m < 1e-6) {
      sectors.push({ mass: 0, hue: 0, chroma: 0, lightness: 0 })
      continue
    }
    let hue = Math.atan2(vy[k], vx[k]) - k * step
    if (hue > Math.PI) hue -= 2 * Math.PI
    if (hue < -Math.PI) hue += 2 * Math.PI
    sectors.push({ mass: m / n, hue, chroma: sumC[k] / m, lightness: sumL[k] / m })
  }
  return {
    tone,
    tint,
    chroma: chroma / n,
    sectors,
    skin: measureSkin(lab),
    falloff: measureFalloff(lab, width, height),
  }
}
