/**
 * Cinematic looks, designed by hand instead of measured from a photo.
 *
 * They follow how films are lit and graded rather than muting everything:
 * strong colours get deeper instead of greyer, delicate ones are protected, warm
 * light is set against cool shade, and lamps and sun bloom softly.
 */
import type { LookDesign } from "@/lib/color/design"
import type { ReferenceLook } from "./reference-looks"

/** Gold against teal: rich, high separation, the modern blockbuster grade */
const feature: LookDesign = {
  tone: [0.03, 0.065, 0.11, 0.165, 0.26, 0.345, 0.425, 0.5, 0.575, 0.65, 0.73, 0.815, 0.875, 0.92, 0.955],
  tint: { shadows: [-0.013, -0.02], mids: [-0.003, -0.002], highlights: [0.005, 0.014] },
  colours: {
    0: [6, 1.25, 0.175, 0.025],
    30: [36, 1.25, 0.185, 0.02],
    60: [62, 1.32, 0.15, -0.015],
    90: [86, 1.15, 0.125, 0.005],
    120: [125, 1.05, 0.1, 0.055],
    150: [165, 1.1, 0.095, 0.055],
    180: [203, 1.2, 0.105, 0.05],
    210: [228, 1.22, 0.115, 0.05],
    240: [240, 1.18, 0.12, 0.06],
    270: [251, 1.08, 0.122, 0.08],
    300: [300, 1.35, 0.125, 0.03],
    330: [344, 1.4, 0.15, 0.02],
  },
  vignette: 0.12,
  glow: 0.55,
  mood: 0.4,
  depth: 0.45,
}

/** Everything bathed in warm light, with creamy highlights and soft blacks */
const print: LookDesign = {
  tone: [0.055, 0.09, 0.135, 0.19, 0.28, 0.365, 0.44, 0.515, 0.59, 0.665, 0.74, 0.82, 0.88, 0.92, 0.95],
  tint: { shadows: [-0.004, -0.004], mids: [0.006, 0.013], highlights: [0.008, 0.028] },
  colours: {
    0: [12, 1.22, 0.17, 0.015],
    30: [42, 1.25, 0.18, 0.005],
    60: [65, 1.35, 0.155, -0.02],
    90: [90, 1.15, 0.125, 0],
    120: [119, 1, 0.1, 0.045],
    150: [156, 0.95, 0.085, 0.045],
    180: [196, 1.05, 0.09, 0.045],
    210: [221, 1.1, 0.1, 0.04],
    240: [233, 1.08, 0.105, 0.05],
    270: [245, 1.02, 0.108, 0.065],
    300: [316, 1.35, 0.12, 0.02],
    330: [352, 1.42, 0.155, 0.01],
  },
  vignette: 0.1,
  glow: 0.65,
  mood: 0.35,
  depth: 0.35,
}

/** Cool, quiet and restrained, with warm accents left to stand out */
const steel: LookDesign = {
  tone: [0.02, 0.055, 0.1, 0.155, 0.245, 0.325, 0.4, 0.475, 0.55, 0.625, 0.705, 0.795, 0.865, 0.915, 0.955],
  tint: { shadows: [-0.01, -0.02], mids: [-0.007, -0.012], highlights: [-0.002, -0.002] },
  colours: {
    0: [6, 1.05, 0.17, 0.035],
    30: [35, 1.05, 0.17, 0.03],
    60: [61, 0.95, 0.115, 0],
    90: [90, 0.75, 0.085, 0.015],
    120: [130, 0.66, 0.065, 0.05],
    150: [170, 0.7, 0.065, 0.05],
    180: [210, 0.85, 0.078, 0.05],
    210: [230, 0.92, 0.085, 0.05],
    240: [244, 0.95, 0.092, 0.06],
    270: [253, 0.88, 0.095, 0.08],
    300: [286, 1.05, 0.095, 0.03],
    330: [336, 1.1, 0.12, 0.03],
  },
  vignette: 0.16,
  glow: 0.45,
  mood: 0.25,
  depth: 0.5,
}

/** Near-black room, bright lights, warm skin: made for the gym */
const blackout: LookDesign = {
  tone: [0, 0.02, 0.045, 0.05, 0.065, 0.085, 0.095, 0.11, 0.13, 0.15, 0.17, 0.225, 0.31, 0.44, 0.7],
  tint: { shadows: [0.004, -0.006], mids: [0.006, -0.002], highlights: [0.006, 0.002] },
  colours: {},
  vignette: 0.2,
  glow: 0.06,
  mood: 0,
  depth: 0,
  skin: { saturation: 0.145, lightness: 0.36 },
}

export const CINEMATIC_LOOKS: ReferenceLook[] = [
  {
    id: "cinematic-feature-film",
    name: "Feature Film",
    category: "cinematic",
    thumbnail: "/looks/cinematic-01.jpg",
    design: feature,
    defaultIntensity: 100,
  },
  {
    id: "cinematic-film-print",
    name: "Film Print",
    category: "cinematic",
    thumbnail: "/looks/cinematic-02.jpg",
    design: print,
    defaultIntensity: 100,
  },
  {
    id: "cinematic-cold-steel",
    name: "Cold Steel",
    category: "cinematic",
    thumbnail: "/looks/cinematic-03.jpg",
    design: steel,
    defaultIntensity: 100,
  },
  {
    id: "cinematic-blackout",
    name: "Blackout",
    category: "cinematic",
    thumbnail: "/looks/cinematic-04.jpg",
    design: blackout,
    defaultIntensity: 100,
  },
]
