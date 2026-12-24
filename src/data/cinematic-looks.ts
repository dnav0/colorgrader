/**
 * Cinematic looks, designed by hand instead of measured from a photo.
 *
 * Phone cameras push skies to neon blue and foliage to neon green. These looks
 * pull both back to where film puts them, deepen the contrast, and separate cool
 * shadows from warm light, while skin is left natural.
 */
import type { LookDesign } from "@/lib/color/design"
import type { ReferenceLook } from "./reference-looks"

/** Teal shadows against warm light: the modern blockbuster grade */
const feature: LookDesign = {
  tone: [0.04, 0.08, 0.125, 0.175, 0.255, 0.325, 0.39, 0.455, 0.52, 0.59, 0.67, 0.765, 0.845, 0.905, 0.95],
  tint: { shadows: [-0.012, -0.017], mids: [-0.003, 0.001], highlights: [0.003, 0.013] },
  colours: {
    30: [32, 0.13, 0.48],
    60: [62, 0.075, 0.58],
    90: [100, 0.066, 0.52],
    120: [118, 0.058, 0.46],
    150: [144, 0.045, 0.44],
    180: [192, 0.05, 0.46],
    210: [220, 0.06, 0.53],
    240: [245, 0.076, 0.58],
    270: [256, 0.077, 0.55],
    300: [294, 0.05, 0.53],
  },
  saturation: 0.97,
  vignette: 0.13,
}

/** Creamy highlights and soft, slightly faded shadows, like a projected print */
const print: LookDesign = {
  tone: [0.06, 0.1, 0.145, 0.195, 0.27, 0.335, 0.4, 0.465, 0.535, 0.605, 0.685, 0.78, 0.855, 0.91, 0.95],
  tint: { shadows: [-0.007, -0.006], mids: [0.003, 0.009], highlights: [0.005, 0.022] },
  colours: {
    30: [36, 0.13, 0.5],
    60: [64, 0.085, 0.6],
    90: [98, 0.07, 0.55],
    120: [114, 0.06, 0.49],
    150: [138, 0.045, 0.46],
    180: [186, 0.045, 0.48],
    210: [214, 0.05, 0.54],
    240: [234, 0.062, 0.59],
    270: [244, 0.062, 0.56],
    300: [302, 0.05, 0.54],
  },
  saturation: 1,
  vignette: 0.1,
}

/** Cold, quiet and desaturated, for overcast streets and serious moods */
const steel: LookDesign = {
  tone: [0.025, 0.06, 0.105, 0.155, 0.235, 0.305, 0.375, 0.44, 0.515, 0.585, 0.665, 0.76, 0.84, 0.9, 0.945],
  tint: { shadows: [-0.01, -0.016], mids: [-0.007, -0.008], highlights: [-0.002, 0.002] },
  colours: {
    30: [32, 0.11, 0.45],
    60: [60, 0.05, 0.54],
    90: [96, 0.045, 0.5],
    120: [122, 0.036, 0.42],
    150: [150, 0.03, 0.41],
    180: [200, 0.035, 0.45],
    210: [222, 0.04, 0.5],
    240: [244, 0.05, 0.54],
    270: [254, 0.05, 0.51],
    300: [284, 0.038, 0.5],
  },
  saturation: 0.74,
  vignette: 0.18,
}

/** Near-black room, bright lights, warm skin: made for the gym */
const blackout: LookDesign = {
  tone: [0, 0.02, 0.045, 0.05, 0.065, 0.085, 0.095, 0.11, 0.13, 0.15, 0.17, 0.225, 0.31, 0.44, 0.7],
  tint: { shadows: [0.004, -0.006], mids: [0.006, -0.002], highlights: [0.006, 0.002] },
  colours: {},
  saturation: 0.9,
  vignette: 0.2,
  skin: { saturation: 0.145, lightness: 0.31 },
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
