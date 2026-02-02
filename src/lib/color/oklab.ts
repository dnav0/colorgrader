/**
 * OKLab color space utilities
 * Uses culori for accurate color space conversions
 */
import { oklab, formatRgb, type Oklab } from "culori"

/** OKLab color representation */
export interface OklabColor {
  l: number // Lightness: 0-1
  a: number // Green-red axis: roughly -0.4 to 0.4
  b: number // Blue-yellow axis: roughly -0.4 to 0.4
}

/** RGB color representation (0-255 range) */
export interface RgbColor {
  r: number
  g: number
  b: number
}

/** Number of binary search iterations for gamut mapping (12 = precision ~0.0001) */
const GAMUT_ITERATIONS = 12

/** Tolerance for gamut boundary check */
const GAMUT_TOLERANCE = 0.001

/**
 * Convert RGB (0-255) to OKLab
 * @param r Red channel (0-255)
 * @param g Green channel (0-255)
 * @param b Blue channel (0-255)
 * @returns OKLab color
 */
export function rgbToOklab(r: number, g: number, b: number): OklabColor {
  const lab = oklab({ mode: "rgb", r: r / 255, g: g / 255, b: b / 255 }) as Oklab
  return {
    l: lab.l,
    a: lab.a,
    b: lab.b,
  }
}

/**
 * Convert OKLab to linear RGB (0-1 range)
 * Direct matrix conversion without culori for performance in tight loops
 */
function oklabToLinearRgb(
  l: number,
  a: number,
  b: number
): { r: number; g: number; b: number } {
  // OKLab to LMS (approximate cube roots)
  const l_ = l + 0.3963377774 * a + 0.2158037573 * b
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b
  const s_ = l - 0.0894841775 * a - 1.291485548 * b

  // Cube to get LMS
  const lms_l = l_ * l_ * l_
  const lms_m = m_ * m_ * m_
  const lms_s = s_ * s_ * s_

  // LMS to linear sRGB
  return {
    r: +4.0767416621 * lms_l - 3.3077115913 * lms_m + 0.2309699292 * lms_s,
    g: -1.2684380046 * lms_l + 2.6097574011 * lms_m - 0.3413193965 * lms_s,
    b: -0.0041960863 * lms_l - 0.7034186147 * lms_m + 1.707614701 * lms_s,
  }
}

/**
 * Convert linear RGB to sRGB (apply gamma)
 */
function linearToSrgb(x: number): number {
  if (x <= 0.0031308) {
    return x * 12.92
  }
  return 1.055 * Math.pow(x, 1 / 2.4) - 0.055
}

/**
 * Convert sRGB to linear RGB (remove gamma)
 * Inverse of linearToSrgb
 */
export function srgbToLinear(x: number): number {
  if (x <= 0.04045) {
    return x / 12.92
  }
  return Math.pow((x + 0.055) / 1.055, 2.4)
}

/**
 * Check if linear RGB values are within sRGB gamut
 */
function isInGamut(r: number, g: number, b: number): boolean {
  return (
    r >= -GAMUT_TOLERANCE &&
    r <= 1 + GAMUT_TOLERANCE &&
    g >= -GAMUT_TOLERANCE &&
    g <= 1 + GAMUT_TOLERANCE &&
    b >= -GAMUT_TOLERANCE &&
    b <= 1 + GAMUT_TOLERANCE
  )
}

/**
 * Convert OKLab to RGB (0-255) with hard clamp
 * Original function kept for backward compatibility
 *
 * @param l Lightness (0-1)
 * @param a Green-red axis
 * @param b Blue-yellow axis
 * @returns RGB color with values clamped to 0-255
 */
export function oklabToRgb(l: number, a: number, b: number): RgbColor {
  const rgbString = formatRgb({ mode: "oklab", l, a, b })

  // Parse the rgb() string - formatRgb returns "rgb(r, g, b)" or "rgba(r, g, b, a)"
  const match = rgbString.match(/rgba?\(([^)]+)\)/)
  if (!match) {
    // Fallback for edge cases
    return { r: 0, g: 0, b: 0 }
  }

  const parts = match[1].split(",").map((p: string) => parseFloat(p.trim()))
  const [r, g, b_val] = parts

  // Clamp to 0-255 range
  return {
    r: Math.round(Math.max(0, Math.min(255, r))),
    g: Math.round(Math.max(0, Math.min(255, g))),
    b: Math.round(Math.max(0, Math.min(255, b_val))),
  }
}

/**
 * Convert OKLab to RGB with soft gamut clipping via chroma reduction
 *
 * Instead of hard clamping RGB values (which causes hue shifts and unnatural colors),
 * this function reduces chroma (saturation) while preserving lightness and hue
 * until the color fits within the sRGB gamut.
 *
 * Algorithm:
 * 1. Try direct conversion
 * 2. If out of gamut, convert to cylindrical form (L, chroma, hue)
 * 3. Binary search to find maximum in-gamut chroma
 * 4. Return color with reduced chroma
 *
 * @param l Lightness (0-1)
 * @param a Green-red axis
 * @param b Blue-yellow axis
 * @returns RGB color with perceptually correct gamut mapping
 */
export function oklabToRgbSoft(l: number, a: number, b: number): RgbColor {
  // Clamp lightness to valid range
  const clampedL = Math.max(0, Math.min(1, l))

  // Try direct conversion first
  const linearRgb = oklabToLinearRgb(clampedL, a, b)

  if (isInGamut(linearRgb.r, linearRgb.g, linearRgb.b)) {
    // In gamut - convert to sRGB and return
    return {
      r: Math.round(Math.max(0, Math.min(255, linearToSrgb(linearRgb.r) * 255))),
      g: Math.round(Math.max(0, Math.min(255, linearToSrgb(linearRgb.g) * 255))),
      b: Math.round(Math.max(0, Math.min(255, linearToSrgb(linearRgb.b) * 255))),
    }
  }

  // Out of gamut - reduce chroma while preserving hue
  const chroma = Math.sqrt(a * a + b * b)

  // If chroma is nearly zero, just clamp lightness
  if (chroma < 0.0001) {
    const gray = Math.round(Math.max(0, Math.min(255, linearToSrgb(clampedL) * 255)))
    return { r: gray, g: gray, b: gray }
  }

  const hue = Math.atan2(b, a)

  // Binary search for maximum in-gamut chroma
  let lowC = 0
  let highC = chroma
  let bestC = 0

  for (let i = 0; i < GAMUT_ITERATIONS; i++) {
    const midC = (lowC + highC) / 2
    const testA = midC * Math.cos(hue)
    const testB = midC * Math.sin(hue)
    const testRgb = oklabToLinearRgb(clampedL, testA, testB)

    if (isInGamut(testRgb.r, testRgb.g, testRgb.b)) {
      bestC = midC
      lowC = midC
    } else {
      highC = midC
    }
  }

  // Convert the gamut-mapped color
  const finalA = bestC * Math.cos(hue)
  const finalB = bestC * Math.sin(hue)
  const finalRgb = oklabToLinearRgb(clampedL, finalA, finalB)

  return {
    r: Math.round(Math.max(0, Math.min(255, linearToSrgb(finalRgb.r) * 255))),
    g: Math.round(Math.max(0, Math.min(255, linearToSrgb(finalRgb.g) * 255))),
    b: Math.round(Math.max(0, Math.min(255, linearToSrgb(finalRgb.b) * 255))),
  }
}
