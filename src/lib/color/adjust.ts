/**
 * The user's own adjustments, folded into a solved grade.
 *
 * Everything lands in the grade itself, mostly in its colour table, so photos,
 * previews and video need no extra steps and always agree.
 */
import { clamp, skinWeight, smoothstep } from "./analysis"
import { CURVE_SIZE, LUT_SIZE, lutValue } from "./grade"
import type { Grade } from "./grade"

/** All run from -1 to 1 with 0 as "leave it", except fade and grain: 0 to 1 */
export interface Adjustments {
  light: number
  contrast: number
  highlights: number
  shadows: number
  warmth: number
  colour: number
  fade: number
  glow: number
  vignette: number
  grain: number
}

export const NO_ADJUSTMENTS: Adjustments = {
  light: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  warmth: 0,
  colour: 0,
  fade: 0,
  glow: 0,
  vignette: 0,
  grain: 0,
}

export const isUntouched = (a: Adjustments) => Object.values(a).every((v) => v === 0)

/** A grade that changes nothing */
export const IDENTITY: Grade = (() => {
  const N = LUT_SIZE
  const lut = new Float32Array(N * N * N * 3)
  for (let k = 0, o = 0; k < N; k++) {
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++, o += 3) {
        lut[o] = i / (N - 1)
        lut[o + 1] = lutValue(j)
        lut[o + 2] = lutValue(k)
      }
    }
  }
  return {
    gains: [1, 1, 1],
    curve: Float32Array.from({ length: CURVE_SIZE }, (_, i) => i / (CURVE_SIZE - 1)),
    detail: new Float32Array(CURVE_SIZE).fill(1),
    lut,
    vignette: 0,
    glow: 0,
    depth: 0,
    grain: 0,
  }
})()

const TONE_STEPS = 512

/** Light, contrast, highlights, shadows and fade as one curve over lightness */
function toneCurve(a: Adjustments): Float32Array {
  return Float32Array.from({ length: TONE_STEPS + 1 }, (_, i) => {
    let y = Math.pow(i / TONE_STEPS, Math.pow(2, -0.75 * a.light))
    const steeper = y * y * (3 - 2 * y)
    const flatter = 0.5 + (y - 0.5) * 0.5
    y += a.contrast > 0 ? (steeper - y) * a.contrast * 0.85 : (y - flatter) * a.contrast * 0.8
    y += a.shadows * (a.shadows > 0 ? 1.5 : 0.8) * y * (1 - y) ** 3
    y += a.highlights * (a.highlights > 0 ? 0.8 : 1.4) * y ** 3 * (1 - y)
    y += a.fade * 0.13 * (1 - y) ** 3
    return clamp(y, 0, 1)
  })
}

/** A style at some strength (0-1) with adjustments on top. Null means no style. */
export function applyEdits(style: Grade | null, strength: number, a: Adjustments): Grade {
  const from = IDENTITY
  const to = style ?? IDENTITY
  const s = style ? clamp(strength, 0, 1) : 0
  if (s === 1 && isUntouched(a)) return to

  const mix = (x: number, y: number) => x + (y - x) * s
  const mixAll = (x: Float32Array, y: Float32Array) =>
    s === 0 ? x : s === 1 ? y : x.map((v, i) => mix(v, y[i]))
  const base = mixAll(from.lut, to.lut)

  let lut = base
  if (a.light || a.contrast || a.highlights || a.shadows || a.fade || a.warmth || a.colour) {
    const tone = toneCurve(a)
    lut = new Float32Array(base.length)
    for (let o = 0; o < base.length; o += 3) {
      const L = base[o]
      const x = L * TONE_STEPS
      const i = Math.min(TONE_STEPS - 1, x | 0)
      const y = tone[i] + (tone[i + 1] - tone[i]) * (x - i)
      // Colour follows brightness, so lifting a face does not grey it
      const k = L > 0.02 ? clamp(y / L, 0.2, 2.2) ** 0.9 : 1
      let ca = base[o + 1] * k
      let cb = base[o + 2] * k

      if (a.colour !== 0) {
        const c = Math.hypot(ca, cb)
        // Boosts favour muted colours, and go easy on skin
        const boost =
          0.9 * (1 - 0.55 * smoothstep(0.08, 0.26, c)) * (1 - 0.6 * skinWeight(y, ca, cb))
        const gain = 1 + a.colour * (a.colour > 0 ? boost : 1)
        ca *= gain
        cb *= gain
      }
      if (a.warmth !== 0) {
        const window = smoothstep(0, 0.3, y) * (1 - 0.7 * smoothstep(0.88, 1, y))
        ca += a.warmth * 0.012 * window
        cb += a.warmth * 0.045 * window
      }
      lut[o] = y
      lut[o + 1] = ca
      lut[o + 2] = cb
    }
  }

  // Below zero these take away what the style adds; above, they add more
  const extend = (value: number, by: number, most: number) =>
    by < 0 ? value * (1 + by) : value + by * most
  return {
    gains: [mix(1, to.gains[0]), mix(1, to.gains[1]), mix(1, to.gains[2])],
    curve: mixAll(from.curve, to.curve),
    detail: mixAll(from.detail, to.detail),
    lut,
    vignette: clamp(extend(to.vignette * s, a.vignette, 0.6), 0, 0.85),
    glow: extend(to.glow * s, a.glow, 1.2),
    depth: to.depth * s,
    grain: a.grain,
  }
}
