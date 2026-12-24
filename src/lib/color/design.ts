/**
 * Looks designed by hand, the way a colourist would specify them: a target tone
 * scale, split-toning, and where each family of colours should land.
 */
import { HUE_SECTORS, QUANTILES, TINT_ZONES } from "./analysis"
import type { Profile, SkinTone } from "./analysis"

export interface LookDesign {
  /** Target lightness at each of QUANTILES */
  tone: number[]
  /** Tint of neutrals in OKLab [a, b] for shadows, midtones and highlights */
  tint: { shadows: [number, number]; mids: [number, number]; highlights: [number, number] }
  /**
   * Where colours should land, keyed by OKLCH hue in steps of 30 degrees:
   * [hue, chroma, lightness]. Hues left out are not touched.
   */
  colours: Record<number, [number, number, number]>
  saturation: number
  vignette: number
  /** How people should look in a dark scene; only used by low-key looks */
  skin?: Omit<SkinTone, "mass">
}

export function designLook(design: LookDesign): Profile {
  const { shadows, mids, highlights } = design.tint
  const tint = new Float32Array(TINT_ZONES * 2)
  for (let z = 0; z < TINT_ZONES; z++) {
    const t = (z / (TINT_ZONES - 1)) * 2
    const [from, to, f] = t < 1 ? [shadows, mids, t] : [mids, highlights, t - 1]
    tint[z * 2] = from[0] * (1 - f) + to[0] * f
    tint[z * 2 + 1] = from[1] * (1 - f) + to[1] * f
  }
  if (design.tone.length !== QUANTILES.length) {
    throw new Error(`A look needs ${QUANTILES.length} tone values`)
  }
  const step = 360 / HUE_SECTORS
  return {
    tone: Float32Array.from(design.tone),
    tint,
    chroma: 0,
    sectors: Array.from({ length: HUE_SECTORS }, (_, k) => {
      const colour = design.colours[k * step]
      if (!colour) return { mass: 0, hue: 0, chroma: 0, lightness: 0 }
      const [hue, chroma, lightness] = colour
      return { mass: 1, hue: ((hue - k * step) * Math.PI) / 180, chroma, lightness }
    }),
    skin: design.skin
      ? { mass: 1, ...design.skin }
      : { mass: 0, saturation: 0, lightness: 0 },
    falloff: 0,
    design: { saturation: design.saturation, vignette: design.vignette },
  }
}
