/**
 * Fast sRGB <-> OKLab conversions for per-pixel loops.
 *
 * All functions write into caller-supplied arrays so the hot loops never
 * allocate. Matrices: Björn Ottosson, https://bottosson.github.io/posts/oklab/
 */

/** sRGB byte -> linear light */
export const SRGB_TO_LINEAR = new Float32Array(256)
for (let i = 0; i < 256; i++) {
  const x = i / 255
  SRGB_TO_LINEAR[i] = x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)
}

const ENCODE_STEPS = 16384
/** Linear light -> sRGB on a 0-255 float scale (kept fractional for dithering) */
const LINEAR_TO_SRGB = new Float32Array(ENCODE_STEPS + 1)
for (let i = 0; i <= ENCODE_STEPS; i++) {
  const x = i / ENCODE_STEPS
  LINEAR_TO_SRGB[i] =
    255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055)
}

/** Encode linear light to sRGB, returned on a fractional 0-255 scale. */
export function encodeSrgb(x: number): number {
  if (x <= 0) return 0
  if (x >= 1) return 255
  return LINEAR_TO_SRGB[(x * ENCODE_STEPS + 0.5) | 0]
}

export function linearToOklab(
  r: number,
  g: number,
  b: number,
  out: Float32Array | Float64Array,
  o = 0
): void {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  out[o] = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  out[o + 1] = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  out[o + 2] = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
}

export function oklabToLinear(
  L: number,
  a: number,
  b: number,
  out: Float32Array | Float64Array,
  o = 0
): void {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b
  const s_ = L - 0.0894841775 * a - 1.291485548 * b
  const l = l_ * l_ * l_
  const m = m_ * m_ * m_
  const s = s_ * s_ * s_
  out[o] = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
  out[o + 1] = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
  out[o + 2] = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
}

// ----------------------------------------------------------------------------
// Gamut boundary
// ----------------------------------------------------------------------------

export const GAMUT_L = 64
export const GAMUT_H = 180

/** Largest in-gamut sRGB chroma for each (lightness, hue) cell */
export const MAX_CHROMA = new Float32Array((GAMUT_L + 1) * GAMUT_H)
/** Smallest boundary chroma at each lightness: below this, every hue is safe */
const SAFE_CHROMA = new Float32Array(GAMUT_L + 1)
{
  const rgb = new Float64Array(3)
  for (let i = 0; i <= GAMUT_L; i++) {
    const L = i / GAMUT_L
    let safe = 1
    for (let j = 0; j < GAMUT_H; j++) {
      const h = (j / GAMUT_H) * 2 * Math.PI
      const ca = Math.cos(h)
      const cb = Math.sin(h)
      let lo = 0
      let hi = 0.4
      for (let k = 0; k < 18; k++) {
        const c = (lo + hi) / 2
        oklabToLinear(L, c * ca, c * cb, rgb)
        const ok =
          Math.min(rgb[0], rgb[1], rgb[2]) >= -1e-5 &&
          Math.max(rgb[0], rgb[1], rgb[2]) <= 1 + 1e-5
        if (ok) lo = c
        else hi = c
      }
      MAX_CHROMA[i * GAMUT_H + j] = lo
      if (lo < safe) safe = lo
    }
    SAFE_CHROMA[i] = safe
  }
}

/** Fraction of the available chroma that passes through untouched */
export const KNEE = 0.82

/**
 * Hue- and lightness-preserving gamut compression.
 *
 * Returns the factor to scale (a, b) by. Colours well inside sRGB return 1;
 * colours near or past the boundary roll off smoothly instead of clipping, so
 * saturated areas keep their texture.
 */
export function gamutScale(L: number, a: number, b: number): number {
  const c2 = a * a + b * b
  const x = (L <= 0 ? 0 : L >= 1 ? 1 : L) * GAMUT_L
  const i = Math.min(GAMUT_L - 1, x | 0)
  const f = x - i
  const safe = (SAFE_CHROMA[i] * (1 - f) + SAFE_CHROMA[i + 1] * f) * KNEE
  if (c2 <= safe * safe) return 1

  let h = (Math.atan2(b, a) / (2 * Math.PI)) * GAMUT_H
  if (h < 0) h += GAMUT_H
  const j0 = (h | 0) % GAMUT_H
  const j1 = (j0 + 1) % GAMUT_H
  const g = h - (h | 0)
  const r0 = i * GAMUT_H
  const r1 = r0 + GAMUT_H
  const max =
    (MAX_CHROMA[r0 + j0] * (1 - g) + MAX_CHROMA[r0 + j1] * g) * (1 - f) +
    (MAX_CHROMA[r1 + j0] * (1 - g) + MAX_CHROMA[r1 + j1] * g) * f
  const c = Math.sqrt(c2)
  const knee = max * KNEE
  if (c <= knee) return 1
  const room = max - knee
  if (room <= 1e-6) return max / c
  const over = c - knee
  return (knee + (room * over) / (over + room)) / c
}
