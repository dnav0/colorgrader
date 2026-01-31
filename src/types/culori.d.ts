/**
 * Type declarations for culori library
 * https://culorijs.org/
 */
declare module 'culori' {
  export interface Oklab {
    mode: 'oklab'
    l: number
    a: number
    b: number
    alpha?: number
  }

  export interface Rgb {
    mode: 'rgb'
    r: number
    g: number
    b: number
    alpha?: number
  }

  /**
   * Convert a color to OKLab color space
   */
  export function oklab(color: { mode: string; r?: number; g?: number; b?: number }): Oklab | undefined

  /**
   * Format a color as an RGB string
   */
  export function formatRgb(color: { mode: string; l?: number; a?: number; b?: number }): string
}
