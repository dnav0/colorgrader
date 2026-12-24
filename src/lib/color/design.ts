/**
 * Looks designed by hand, the way a colourist would specify them: a target tone
 * scale, split-toning, and where each family of colours should land.
 */
import { HUE_SECTORS, QUANTILES, TINT_ZONES } from "./analysis"
import type { ColourShape, Profile, SkinTone } from "./analysis"

export interface LookDesign {
  /** Target lightness at each of QUANTILES */
  tone: number[]
  /** Tint of neutrals in OKLab [a, b] for shadows, midtones and highlights */
  tint: { shadows: [number, number]; mids: [number, number]; highlights: [number, number] }
  /**
   * How each family of colours is rendered, keyed by OKLCH hue in steps of 30
   * degrees: [target hue, richness, chroma cap, deepen]. See ColourShape. Hues
   * left out are not touched.
   */
  colours: Record<number, [number, number, number, number]>
  vignette: number
  glow: number
  mood: number
  depth: number
  /** Hues that yellow moves to where it is light, and where it is not */
  yellow: { light: number; shade: number }
  mono?: boolean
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
    sectors: Array.from({ length: HUE_SECTORS }, () => ({
      mass: 0,
      hue: 0,
      chroma: 0,
      lightness: 0,
    })),
    skin: design.skin
      ? { mass: 1, ...design.skin }
      : { mass: 0, saturation: 0, lightness: 0 },
    falloff: 0,
    design: {
      colours: Array.from({ length: HUE_SECTORS }, (_, k): ColourShape => {
        const [to, rich, cap, deepen] = design.colours[k * step] ?? [k * step, 1, 0.4, 0]
        return { turn: ((to - k * step) * Math.PI) / 180, rich, cap, deepen }
      }),
      vignette: design.vignette,
      glow: design.glow,
      mood: design.mood,
      depth: design.depth,
      yellow: {
        light: ((design.yellow.light - 90) * Math.PI) / 180,
        shade: ((design.yellow.shade - 90) * Math.PI) / 180,
      },
      mono: design.mono ?? false,
    },
  }
}
