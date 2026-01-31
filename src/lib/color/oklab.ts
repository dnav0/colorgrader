/**
 * OKLab color space utilities
 * Uses culori for accurate color space conversions
 */
import { oklab, formatRgb, type Oklab, type Rgb } from "culori"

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
 * Convert OKLab to RGB (0-255)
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

  const parts = match[1].split(",").map((p) => parseFloat(p.trim()))
  const [r, g, b_val] = parts

  // Clamp to 0-255 range
  return {
    r: Math.round(Math.max(0, Math.min(255, r))),
    g: Math.round(Math.max(0, Math.min(255, g))),
    b: Math.round(Math.max(0, Math.min(255, b_val))),
  }
}
