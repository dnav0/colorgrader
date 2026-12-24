/**
 * The built-in styles, designed by hand instead of measured from one photo.
 *
 * Their targets come from comparing about 180 photos that people collected as
 * cinematic with ordinary snapshots. The cinematic ones are not simply darker or
 * greyer. They keep to one or two colour families, so greens are quiet and blues
 * lean to teal while warm tones stay rich and properly orange, and their blacks
 * are soft. On top of that, delicate colours are protected and lamps bloom.
 */
import type { Profile } from "@/lib/color/analysis"
import { designLook } from "@/lib/color/design"
import type { LookDesign } from "@/lib/color/design"

/** The all-rounder: soft blacks, quiet greens, warm light against cool shade */
const feature: LookDesign = {
  tone: [0.165, 0.215, 0.23, 0.25, 0.285, 0.33, 0.385, 0.445, 0.51, 0.59, 0.685, 0.8, 0.87, 0.915, 0.95],
  tint: { shadows: [-0.012, -0.017], mids: [-0.004, -0.004], highlights: [0.006, 0.016] },
  colours: {
    0: [8, 1.25, 0.17, 0.025],
    30: [38, 1.4, 0.18, 0.015],
    60: [51, 1.7, 0.17, -0.02],
    90: [90, 1.05, 0.11, 0.015],
    120: [130, 0.78, 0.075, 0.06],
    150: [170, 0.85, 0.075, 0.06],
    180: [205, 1.1, 0.095, 0.055],
    210: [225, 1.2, 0.118, 0.055],
    240: [235, 1.2, 0.13, 0.065],
    270: [243, 1.15, 0.138, 0.085],
    300: [296, 1.2, 0.11, 0.035],
    330: [346, 1.4, 0.145, 0.02],
  },
  vignette: 0.13,
  glow: 0.55,
  mood: 0.5,
  depth: 0.7,
  yellow: { light: 70, shade: 108 },
}

/** Teal and orange with the volume up */
const blockbuster: LookDesign = {
  tone: [0.14, 0.18, 0.2, 0.23, 0.28, 0.335, 0.395, 0.46, 0.53, 0.61, 0.705, 0.82, 0.89, 0.93, 0.96],
  tint: { shadows: [-0.024, -0.024], mids: [-0.008, -0.006], highlights: [0.012, 0.024] },
  colours: {
    0: [16, 1.35, 0.18, 0.02],
    30: [43, 1.5, 0.19, 0.01],
    60: [51, 1.85, 0.175, -0.03],
    90: [82, 1.1, 0.12, 0],
    120: [150, 0.7, 0.07, 0.065],
    150: [188, 0.95, 0.08, 0.065],
    180: [208, 1.25, 0.1, 0.06],
    210: [218, 1.25, 0.108, 0.065],
    240: [221, 1.2, 0.12, 0.075],
    270: [226, 1.1, 0.122, 0.095],
    300: [270, 0.9, 0.09, 0.05],
    330: [358, 1.3, 0.14, 0.02],
  },
  vignette: 0.16,
  glow: 0.6,
  mood: 0.55,
  depth: 0.75,
  yellow: { light: 66, shade: 104 },
}

/** Warm light, creamy highlights and faded blacks, like a projected print */
const print: LookDesign = {
  tone: [0.2, 0.245, 0.26, 0.285, 0.33, 0.38, 0.435, 0.495, 0.555, 0.625, 0.71, 0.81, 0.87, 0.91, 0.94],
  tint: { shadows: [-0.003, -0.004], mids: [0.006, 0.012], highlights: [0.008, 0.026] },
  colours: {
    0: [14, 1.25, 0.165, 0.015],
    30: [42, 1.35, 0.175, 0.005],
    60: [55, 1.6, 0.16, -0.025],
    90: [86, 1.15, 0.12, 0],
    120: [116, 0.82, 0.08, 0.045],
    150: [146, 0.78, 0.07, 0.05],
    180: [200, 0.95, 0.08, 0.045],
    210: [222, 1.02, 0.092, 0.05],
    240: [230, 0.98, 0.095, 0.06],
    270: [238, 0.92, 0.097, 0.08],
    300: [318, 1.25, 0.11, 0.025],
    330: [354, 1.42, 0.15, 0.01],
  },
  vignette: 0.11,
  glow: 0.65,
  mood: 0.35,
  depth: 0.55,
  yellow: { light: 72, shade: 100 },
}

/** Cool, quiet and restrained, with warm accents left to stand out */
const steel: LookDesign = {
  tone: [0.15, 0.195, 0.215, 0.24, 0.285, 0.34, 0.395, 0.455, 0.515, 0.585, 0.675, 0.785, 0.855, 0.905, 0.945],
  tint: { shadows: [-0.012, -0.022], mids: [-0.008, -0.013], highlights: [-0.002, -0.002] },
  colours: {
    0: [8, 1.05, 0.165, 0.035],
    30: [36, 1.1, 0.165, 0.03],
    60: [55, 1.05, 0.12, 0],
    90: [92, 0.68, 0.075, 0.015],
    120: [138, 0.52, 0.05, 0.05],
    150: [180, 0.6, 0.055, 0.05],
    180: [214, 0.8, 0.07, 0.05],
    210: [231, 0.88, 0.078, 0.055],
    240: [241, 0.88, 0.082, 0.07],
    270: [248, 0.8, 0.084, 0.09],
    300: [282, 0.9, 0.08, 0.03],
    330: [340, 1.05, 0.115, 0.03],
  },
  vignette: 0.17,
  glow: 0.45,
  mood: 0.25,
  depth: 0.6,
  yellow: { light: 74, shade: 112 },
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
  yellow: { light: 90, shade: 90 },
  skin: { saturation: 0.145, lightness: 0.36 },
}

/** Black and white with deep skies, bright skin and a strong curve */
const noir: LookDesign = {
  tone: [0.07, 0.11, 0.135, 0.17, 0.235, 0.3, 0.37, 0.445, 0.53, 0.62, 0.72, 0.84, 0.91, 0.955, 0.98],
  tint: { shadows: [0, -0.003], mids: [0.001, 0.002], highlights: [0.001, 0.004] },
  colours: {
    0: [0, 1, 0.4, 0.02],
    30: [30, 1, 0.4, -0.05],
    60: [60, 1, 0.4, -0.07],
    90: [90, 1, 0.4, -0.04],
    120: [120, 1, 0.4, 0.05],
    150: [150, 1, 0.4, 0.09],
    180: [180, 1, 0.4, 0.13],
    210: [210, 1, 0.4, 0.17],
    240: [240, 1, 0.4, 0.2],
    270: [270, 1, 0.4, 0.2],
    300: [300, 1, 0.4, 0.1],
    330: [330, 1, 0.4, 0.04],
  },
  vignette: 0.18,
  glow: 0.5,
  mood: 0,
  depth: 0.6,
  yellow: { light: 90, shade: 90 },
  mono: true,
}

export interface Style {
  id: string
  name: string
  profile: Profile
}

const style = (id: string, name: string, design: LookDesign): Style => ({
  id,
  name,
  profile: designLook(design),
})

export const STYLES: Style[] = [
  style("feature", "Feature", feature),
  style("blockbuster", "Blockbuster", blockbuster),
  style("print", "Print", print),
  style("steel", "Steel", steel),
  style("blackout", "Blackout", blackout),
  style("noir", "Noir", noir),
]
