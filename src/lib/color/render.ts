/**
 * Applies a solved grade to pixels at any resolution.
 *
 * Tone is adjusted on an edge-aware base layer and fine detail is added back, so
 * lifting a dark photo keeps its local contrast instead of turning flat and hazy.
 */
import { clamp, frameRadius, makeProxy, proxyToOklab, smoothstep } from "./analysis"
import type { Pixels } from "./analysis"
import { CURVE_SIZE, LUT_SIZE, lutPosition } from "./grade"
import type { Grade } from "./grade"
import {
  SRGB_TO_LINEAR,
  encodeSrgb,
  gamutScale,
  linearToOklab,
  oklabToLinear,
} from "./oklab"

/** Longest side of the base layer */
export const BASE_SIZE = 384
/** Guided-filter edge threshold (variance of lightness) */
export const BASE_EPS = 0.006

/**
 * Values stored per base-layer cell: gain and offset for lightness, a and b, and
 * the average lightness of the wider surroundings
 */
const CELL = 7

/**
 * Local linear models over lightness, e.g. base = gain * L + offset. The same
 * models predict a and b, which gives an edge-aware estimate of clean colour.
 */
export interface BaseLayer {
  cells: Float32Array
  /** Bloom to add, linear RGB per cell; null when the look has none */
  glow: Float32Array | null
  /** Strength of that bloom after judging whether the picture has real lamps */
  glowAmount: number
  width: number
  height: number
}

function boxBlur(src: Float32Array, width: number, height: number, r: number) {
  const tmp = new Float32Array(src.length)
  const out = new Float32Array(src.length)
  for (let y = 0; y < height; y++) {
    const row = y * width
    let sum = 0
    for (let x = 0; x < Math.min(r, width); x++) sum += src[row + x]
    for (let x = 0; x < width; x++) {
      if (x + r < width) sum += src[row + x + r]
      if (x - r - 1 >= 0) sum -= src[row + x - r - 1]
      tmp[row + x] = sum / (Math.min(width - 1, x + r) - Math.max(0, x - r) + 1)
    }
  }
  for (let x = 0; x < width; x++) {
    let sum = 0
    for (let y = 0; y < Math.min(r, height); y++) sum += tmp[y * width + x]
    for (let y = 0; y < height; y++) {
      if (y + r < height) sum += tmp[(y + r) * width + x]
      if (y - r - 1 >= 0) sum -= tmp[(y - r - 1) * width + x]
      out[y * width + x] =
        sum / (Math.min(height - 1, y + r) - Math.max(0, y - r) + 1)
    }
  }
  return out
}

/** Fast guided filter (He & Sun 2015): solved small, applied at full size. */
export function buildBaseLayer(image: Pixels, grade: Grade): BaseLayer {
  const proxy = makeProxy(image, BASE_SIZE)
  const { width, height } = proxy
  const lab = proxyToOklab(proxy, grade.gains)
  const n = width * height
  const r = Math.max(2, Math.round(Math.max(width, height) / 32))
  const blur = (value: (i: number) => number) => {
    const plane = new Float32Array(n)
    for (let i = 0; i < n; i++) plane[i] = value(i)
    return boxBlur(plane, width, height, r)
  }
  const L = (i: number) => lab[i * 3]
  const mean = blur(L)
  const meanSquare = blur((i) => L(i) * L(i))
  const variance = mean.map((m, i) => Math.max(0, meanSquare[i] - m * m))

  const cells = new Float32Array(n * CELL)
  for (let c = 0; c < 3; c++) {
    const v = (i: number) => lab[i * 3 + c]
    const meanV = c === 0 ? mean : blur(v)
    const meanLV = c === 0 ? meanSquare : blur((i) => L(i) * v(i))
    const slope = mean.map(
      (m, i) => (meanLV[i] - m * meanV[i]) / (variance[i] + BASE_EPS)
    )
    const gain = blur((i) => slope[i])
    const offset = blur((i) => meanV[i] - slope[i] * mean[i])
    for (let i = 0; i < n; i++) {
      cells[i * CELL + c * 2] = gain[i]
      cells[i * CELL + c * 2 + 1] = offset[i]
    }
  }
  const wide = Math.max(3, Math.round(Math.max(width, height) * 0.07))
  let around = boxBlur(mean, width, height, wide)
  around = boxBlur(around, width, height, wide)
  for (let i = 0; i < n; i++) cells[i * CELL + 6] = around[i]
  return { cells, ...buildGlow(proxy.rgb, width, height, grade), width, height }
}

/**
 * Bloom and halation: light sources spill softly into their surroundings, with
 * a warm rim close in, as they do on film. Broad bright areas such as clouds,
 * snow or white walls are not light sources and stay crisp.
 */
function buildGlow(
  rgb: Float32Array,
  width: number,
  height: number,
  grade: Grade
): { glow: Float32Array | null; glowAmount: number } {
  if (grade.glow <= 0) return { glow: null, glowAmount: 0 }
  // Bloom is so soft that half the size is plenty
  const w = Math.max(1, width >> 1)
  const h = Math.max(1, height >> 1)
  const n = w * h
  const size = Math.max(w, h)
  const blur = (src: Float32Array, f: number) => {
    const r = Math.max(1, Math.round(size * f))
    let out = src
    for (let pass = 0; pass < 3; pass++) out = boxBlur(out, w, h, r)
    return out
  }
  const colour = [0, 1, 2].map((c) => resize(rgb, 3, c, width, height, w, h))
  const lightness = new Float32Array(n)
  const lab = new Float32Array(3)
  const [gr, gg, gb] = grade.gains
  for (let i = 0; i < n; i++) {
    linearToOklab(colour[0][i] * gr, colour[1][i] * gg, colour[2][i] * gb, lab)
    lightness[i] = lab[0]
  }
  const around = blur(lightness, 0.04)
  const surroundings = blur(lightness, 0.09)
  const isLight = lightness.map(
    (L, i) =>
      smoothstep(0.78, 0.95, L) *
      smoothstep(0.14, 0.38, L - around[i]) *
      // A lamp shines out of a darker scene; snow or a white dress does not
      (1 - smoothstep(0.5, 0.68, surroundings[i]))
  )
  // Real lamps are few. Many scattered bright spots are sunlit leaves or water,
  // where bloom would only look like haze.
  const share = isLight.reduce((sum, light) => sum + light, 0) / n
  const amount = grade.glow * (1 - smoothstep(0.008, 0.035, share))
  if (amount <= 0) return { glow: null, glowAmount: 0 }

  const glow = new Float32Array(width * height * 3)
  const rim = [1, 0.62, 0.42]
  for (let c = 0; c < 3; c++) {
    const source = colour[c].map((v, i) => v * isLight[i])
    const near = blur(source, 0.006)
    const far = blur(source, 0.03)
    const mixed = near.map((v, i) => amount * (0.4 * v * rim[c] + 0.9 * far[i]))
    const full = resize(mixed, 1, 0, w, h, width, height)
    for (let i = 0; i < full.length; i++) glow[i * 3 + c] = full[i]
  }
  return { glow, glowAmount: amount }
}

/** Bilinear resize of one channel of an interleaved image */
function resize(
  src: Float32Array,
  channels: number,
  channel: number,
  width: number,
  height: number,
  w: number,
  h: number
): Float32Array {
  const out = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    const sy = clamp(((y + 0.5) * height) / h - 0.5, 0, height - 1)
    const y0 = sy | 0
    const y1 = Math.min(height - 1, y0 + 1)
    const fy = sy - y0
    for (let x = 0; x < w; x++) {
      const sx = clamp(((x + 0.5) * width) / w - 0.5, 0, width - 1)
      const x0 = sx | 0
      const x1 = Math.min(width - 1, x0 + 1)
      const fx = sx - x0
      const at = (yy: number, xx: number) => src[(yy * width + xx) * channels + channel]
      out[y * w + x] =
        (at(y0, x0) * (1 - fx) + at(y0, x1) * fx) * (1 - fy) +
        (at(y1, x0) * (1 - fx) + at(y1, x1) * fx) * fy
    }
  }
  return out
}

/** Fixed per-position noise in [0, 1) used to break up banding when rounding */
function dither(x: number, y: number): number {
  const v = 52.9829189 * ((0.06711056 * x + 0.00583715 * y) % 1)
  return v - Math.floor(v)
}

/**
 * Render a horizontal strip of a photo.
 *
 * `strip` holds the rows starting at `top` of an image `fullHeight` tall, so a
 * large photo can be split between workers and stitched without seams.
 * `intensity` blends from the original (0) to the full grade (1).
 */
export function renderStrip(
  strip: Pixels,
  grade: Grade,
  base: BaseLayer,
  intensity = 1,
  top = 0,
  fullHeight = strip.height
): Uint8ClampedArray {
  const { data, width } = strip
  const { gains, curve, detail, lut, vignette, depth } = grade
  const { cells, glow } = base
  const out = new Uint8ClampedArray(data.length)
  const local = new Float64Array(CELL)
  const lab = new Float64Array(3)
  const rgb = new Float64Array(3)
  const N = LUT_SIZE
  const NN = N * N
  const last = N - 1.0001

  for (let row = 0; row < strip.height; row++) {
    const y = top + row
    const by = clamp(((y + 0.5) * base.height) / fullHeight - 0.5, 0, base.height - 1)
    const by0 = Math.min(by | 0, Math.max(0, base.height - 2))
    const fy = by - by0
    const row0 = by0 * base.width
    const row1 = Math.min(base.height - 1, by0 + 1) * base.width

    for (let x = 0; x < width; x++) {
      const i = (row * width + x) * 4
      linearToOklab(
        SRGB_TO_LINEAR[data[i]] * gains[0],
        SRGB_TO_LINEAR[data[i + 1]] * gains[1],
        SRGB_TO_LINEAR[data[i + 2]] * gains[2],
        lab
      )
      const L = lab[0]

      // Edge-aware base lightness at this pixel
      const bx = clamp(((x + 0.5) * base.width) / width - 0.5, 0, base.width - 1)
      const bx0 = Math.min(bx | 0, Math.max(0, base.width - 2))
      const bx1 = Math.min(base.width - 1, bx0 + 1)
      const fx = bx - bx0
      const w00 = (1 - fx) * (1 - fy)
      const w10 = fx * (1 - fy)
      const w01 = (1 - fx) * fy
      const w11 = fx * fy
      const p00 = (row0 + bx0) * CELL
      const p10 = (row0 + bx1) * CELL
      const p01 = (row1 + bx0) * CELL
      const p11 = (row1 + bx1) * CELL
      for (let c = 0; c < CELL; c++) {
        local[c] =
          cells[p00 + c] * w00 + cells[p10 + c] * w10 + cells[p01 + c] * w01 + cells[p11 + c] * w11
      }
      const B = clamp(local[0] * L + local[1], 0, 1)

      // Colour noise reduction: small deviations from the local colour are
      // speckle, larger ones are real detail. The darker the area, the noisier.
      const cleanA = local[2] * L + local[3]
      const cleanB = local[4] * L + local[5]
      const da = lab[1] - cleanA
      const db = lab[2] - cleanB
      const noise = 0.005 + 0.02 * (1 - smoothstep(0.1, 0.55, L))
      const keep = smoothstep(0.3 * noise, 1.8 * noise, Math.sqrt(da * da + db * db))
      const a = cleanA + da * keep
      const b = cleanB + db * keep

      // Tone curve on the base, detail added back
      const cp = B * (CURVE_SIZE - 1)
      const ci = Math.min(CURVE_SIZE - 2, cp | 0)
      const cf = cp - ci
      const toned =
        curve[ci] * (1 - cf) + curve[ci + 1] * cf + (L - B) * detail[ci]
      const shade =
        vignette > 0
          ? 1 -
            vignette *
              smoothstep(0.3, 1, frameRadius(x, y, width, fullHeight)) *
              (1 - smoothstep(0.55, 0.9, toned)) // lights stay lit
          : 1
      // Let shaded areas fall back from their surroundings. Light areas are
      // barely raised: brightening them is what makes a photo look like HDR.
      const step = B - local[6]
      const relief = depth * (step < 0 ? step : 0.15 * step) * 4 * B * (1 - B)
      const L1 = clamp(toned * shade * (1 + relief), 0, 1)

      // In OKLab, scaling L, a and b together is a pure exposure change
      const k = L > 0.02 ? clamp(L1 / L, 0.1, 1.7) : 1

      // Trilinear colour table lookup
      const lx = Math.min(L1 * (N - 1), last)
      const ax = Math.min(lutPosition(a * k) * (N - 1), last)
      const bz = Math.min(lutPosition(b * k) * (N - 1), last)
      const li = lx | 0
      const ai = ax | 0
      const bi = bz | 0
      const u = lx - li
      const v = ax - ai
      const w = bz - bi
      const p = (li + N * ai + NN * bi) * 3
      const c000 = (1 - u) * (1 - v) * (1 - w)
      const c100 = u * (1 - v) * (1 - w)
      const c010 = (1 - u) * v * (1 - w)
      const c110 = u * v * (1 - w)
      const c001 = (1 - u) * (1 - v) * w
      const c101 = u * (1 - v) * w
      const c011 = (1 - u) * v * w
      const c111 = u * v * w
      const pa = p + N * 3
      const pb = p + NN * 3
      const pab = pb + N * 3
      const L2 =
        lut[p] * c000 + lut[p + 3] * c100 + lut[pa] * c010 + lut[pa + 3] * c110 +
        lut[pb] * c001 + lut[pb + 3] * c101 + lut[pab] * c011 + lut[pab + 3] * c111
      const a2 =
        lut[p + 1] * c000 + lut[p + 4] * c100 + lut[pa + 1] * c010 + lut[pa + 4] * c110 +
        lut[pb + 1] * c001 + lut[pb + 4] * c101 + lut[pab + 1] * c011 + lut[pab + 4] * c111
      const b2 =
        lut[p + 2] * c000 + lut[p + 5] * c100 + lut[pa + 2] * c010 + lut[pa + 5] * c110 +
        lut[pb + 2] * c001 + lut[pb + 5] * c101 + lut[pab + 2] * c011 + lut[pab + 5] * c111

      const s = gamutScale(L2, a2, b2)
      oklabToLinear(L2, a2 * s, b2 * s, rgb)
      if (glow) {
        const g00 = (row0 + bx0) * 3
        const g10 = (row0 + bx1) * 3
        const g01 = (row1 + bx0) * 3
        const g11 = (row1 + bx1) * 3
        for (let c = 0; c < 3; c++) {
          const light =
            glow[g00 + c] * w00 + glow[g10 + c] * w10 + glow[g01 + c] * w01 + glow[g11 + c] * w11
          rgb[c] += light * Math.max(0, 1 - rgb[c])
        }
      }
      const n = dither(x, y) - 0.5
      out[i] = data[i] + (encodeSrgb(rgb[0]) - data[i]) * intensity + n
      out[i + 1] = data[i + 1] + (encodeSrgb(rgb[1]) - data[i + 1]) * intensity + n
      out[i + 2] = data[i + 2] + (encodeSrgb(rgb[2]) - data[i + 2]) * intensity + n
      out[i + 3] = data[i + 3]
    }
  }
  return out
}
