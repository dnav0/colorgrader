import { describe, expect, it } from "vitest"
import { SRGB_TO_LINEAR, linearToOklab } from "./oklab"
import type { Pixels } from "./analysis"
import { STYLES } from "../../data/styles"
import { IDENTITY, NO_ADJUSTMENTS, applyEdits } from "./adjust"
import type { Adjustments } from "./adjust"
import { averageGrades, measureLook, solveGrade } from "./grade"
import { buildBaseLayer, renderStrip } from "./render"

type Rgb = [number, number, number]

/** Deterministic noise in [-0.5, 0.5) */
const noise = (n: number) => {
  const v = Math.sin(n * 12.9898) * 43758.5453
  return v - Math.floor(v) - 0.5
}

/** A picture made of coloured blocks, each with a light-to-dark ramp and grain */
function picture(colours: Rgb[], { ev = 0, gains = [1, 1, 1] as Rgb } = {}): Pixels {
  const block = 48
  const width = block * colours.length
  const height = 96
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const colour = colours[Math.floor(x / block)]
      const shade = 0.55 + 0.6 * (y / height)
      const i = (y * width + x) * 4
      for (let c = 0; c < 3; c++) {
        const linear =
          Math.pow((colour[c] * shade + noise(i + c) * 6) / 255, 2.2) * 2 ** ev * gains[c]
        data[i + c] = 255 * Math.pow(Math.max(0, linear), 1 / 2.2)
      }
      data[i + 3] = 255
    }
  }
  return { data, width, height }
}

const SKIN: Rgb[] = [
  [236, 196, 172],
  [198, 142, 112],
  [128, 84, 62],
]
const GREY: Rgb = [140, 140, 140]
const SCENE: Rgb[] = [GREY, SKIN[1], [70, 110, 60], [90, 130, 190], [225, 225, 225], [35, 35, 35]]

const TEAL_LOOK = measureLook(picture([[30, 110, 120], [60, 150, 160], [200, 225, 225], [15, 45, 50]]))
const WARM_LOOK = measureLook(picture([[190, 130, 60], [230, 180, 100], [120, 75, 35], [60, 140, 160]]))
const NIGHT_LOOK = measureLook(picture([[10, 20, 30], [20, 35, 50], [5, 10, 15], [60, 80, 90]]))

function grade(photo: Pixels, look: typeof TEAL_LOOK, intensity = 1) {
  const solved = solveGrade(photo, look)
  return { solved, data: renderStrip(photo, solved, buildBaseLayer(photo, solved), intensity) }
}

/** Mean OKLab colour of one block */
function blockColour(image: { data: Uint8ClampedArray; width: number; height: number }, block: number) {
  const lab = new Float64Array(3)
  const sum = [0, 0, 0]
  let n = 0
  for (let y = 30; y < image.height - 30; y++) {
    for (let x = block * 48 + 12; x < block * 48 + 36; x++) {
      const i = (y * image.width + x) * 4
      linearToOklab(
        SRGB_TO_LINEAR[image.data[i]],
        SRGB_TO_LINEAR[image.data[i + 1]],
        SRGB_TO_LINEAR[image.data[i + 2]],
        lab
      )
      for (let c = 0; c < 3; c++) sum[c] += lab[c]
      n++
    }
  }
  const [L, a, b] = sum.map((s) => s / n)
  return { L, a, b, hue: (Math.atan2(b, a) * 180) / Math.PI, chroma: Math.hypot(a, b) }
}

const difference = (p: Uint8ClampedArray, q: Uint8ClampedArray) => {
  let sum = 0
  for (let i = 0; i < p.length; i++) sum += Math.abs(p[i] - q[i])
  return sum / ((p.length * 3) / 4)
}

describe("colour grade", () => {
  it("gives the same result every time", () => {
    const photo = picture(SCENE)
    expect(grade(photo, TEAL_LOOK).data).toEqual(grade(photo, TEAL_LOOK).data)
  })

  it("leaves the photo alone at zero intensity", () => {
    const photo = picture(SCENE)
    expect(difference(grade(photo, TEAL_LOOK, 0).data, photo.data)).toBeLessThan(0.5)
  })

  it("carries the look's tint into neutral areas", () => {
    const photo = picture(SCENE)
    const teal = blockColour({ ...photo, data: grade(photo, TEAL_LOOK).data }, 0)
    const warm = blockColour({ ...photo, data: grade(photo, WARM_LOOK).data }, 0)
    expect(teal.a).toBeLessThan(-0.01)
    expect(warm.b).toBeGreaterThan(0.01)
  })

  it.each([0, 1, 2])("keeps skin tone %i looking like skin under any look", (tone) => {
    const photo = picture([SKIN[tone], GREY, [225, 225, 225], [35, 35, 35]])
    for (const look of [TEAL_LOOK, WARM_LOOK, NIGHT_LOOK]) {
      const skin = blockColour({ ...photo, data: grade(photo, look).data }, 0)
      expect(skin.hue).toBeGreaterThan(25)
      expect(skin.hue).toBeLessThan(85)
      // Relative to lightness, since a dark look darkens skin as well
      expect(skin.chroma / skin.L).toBeGreaterThan(0.03)
    }
  })

  it("evens out differences in exposure and white balance", () => {
    const normal = picture(SCENE)
    const target = grade(normal, WARM_LOOK).data
    const variants = {
      underexposed: picture(SCENE, { ev: -1.5 }),
      tungsten: picture(SCENE, { gains: [1.25, 0.97, 0.6] }),
    }
    for (const [name, photo] of Object.entries(variants)) {
      const before = difference(photo.data, normal.data)
      const after = difference(grade(photo, WARM_LOOK).data, target)
      expect(after, name).toBeLessThan(before * 0.75)
    }
  })

  it("does not copy the reference's scene brightness for ordinary looks", () => {
    const photo = picture(SCENE)
    const before = blockColour(photo, 0).L
    const dusk = measureLook(picture([[90, 80, 70], [110, 100, 90], [60, 50, 45], [150, 140, 130]]))
    const after = blockColour({ ...photo, data: grade(photo, dusk).data }, 0).L
    expect(Math.abs(before - after)).toBeLessThan(0.12)
  })

  describe("with a deliberately dark look", () => {
    const RED: Rgb = [200, 30, 40]
    const LAMP: Rgb = [400, 400, 400] // bright enough to clip, as lights in a photo do
    const GYM: Rgb[] = [GREY, SKIN[1], RED, LAMP, [60, 60, 62], [90, 90, 92]]
    const MOODY_GYM = measureLook(
      picture([[14, 13, 14], [22, 20, 21], [30, 28, 29], [92, 52, 36], [8, 8, 8], [18, 17, 18]])
    )
    const photo = picture(GYM)
    const { data } = grade(photo, MOODY_GYM)
    const block = (i: number) => blockColour({ ...photo, data }, i)

    it("brings the room down but keeps lights bright", () => {
      expect(block(0).L).toBeLessThan(blockColour(photo, 0).L * 0.65)
      expect(block(3).L).toBeGreaterThan(0.9)
    })

    it("keeps the person brighter than equally lit surroundings, with warm skin", () => {
      const before = blockColour(photo, 1).L / blockColour(photo, 0).L
      expect(block(1).L / block(0).L).toBeGreaterThan(before)
      expect(block(1).chroma / block(1).L).toBeGreaterThan(0.1)
    })

    it("keeps red accents red", () => {
      expect(Math.abs(block(2).hue - blockColour(photo, 2).hue)).toBeLessThan(12)
      expect(block(2).chroma / block(2).L).toBeGreaterThan(0.25)
    })
  })

  it("keeps black black, white white, and tones in order", () => {
    for (const look of [TEAL_LOOK, WARM_LOOK, NIGHT_LOOK]) {
      const { curve } = solveGrade(picture(SCENE), look)
      expect(curve[0]).toBeLessThan(0.06)
      expect(curve[curve.length - 1]).toBeGreaterThan(0.94)
      for (let i = 1; i < curve.length; i++) {
        expect(curve[i]).toBeGreaterThanOrEqual(curve[i - 1])
      }
    }
  })

  describe("with a designed cinematic look", () => {
    const PHONE_SKY: Rgb = [70, 130, 220]
    const PHONE_GRASS: Rgb = [110, 165, 50]
    const photo = picture([PHONE_SKY, PHONE_GRASS, SKIN[1], GREY, [235, 235, 235], [40, 40, 40]])
    const feature = STYLES.find((s) => s.id === "feature")!
    const { data } = grade(photo, feature.profile)
    const before = (i: number) => blockColour(photo, i)
    const after = (i: number) => blockColour({ ...photo, data }, i)

    it("deepens a phone-blue sky without draining it", () => {
      expect(after(0).L).toBeLessThan(before(0).L)
      // Relative to lightness: a deeper blue holds less colour in absolute terms
      expect(after(0).chroma / after(0).L).toBeGreaterThan((before(0).chroma / before(0).L) * 0.8)
      expect(after(0).chroma).toBeLessThan(0.13)
      expect(after(0).hue).toBeGreaterThan(-140)
      expect(after(0).hue).toBeLessThan(-95)
    })

    it("calms neon foliage without turning it brown or grey", () => {
      expect(after(1).chroma).toBeLessThan(before(1).chroma * 0.85)
      // Greens in the cinematic references average 0.04
      expect(after(1).chroma).toBeGreaterThan(0.045)
      expect(after(1).hue).toBeGreaterThan(98)
    })

    it("does not turn flushed skin pink", () => {
      const face = picture([[240, 178, 172], GREY, [235, 235, 235], [40, 40, 40]])
      for (const look of STYLES.filter((s) => !["blackout", "noir"].includes(s.id))) {
        const graded = { ...face, data: grade(face, look.profile).data }
        const was = blockColour(face, 0)
        const now = blockColour(graded, 0)
        expect(now.hue, look.name).toBeGreaterThan(was.hue - 3)
        expect(now.chroma / now.L, look.name).toBeLessThan((was.chroma / was.L) * 1.25)
      }
    })

    it("enriches the faint colours of a dusk sky", () => {
      const dusk = picture([[190, 180, 215], [225, 185, 195], [60, 65, 80], [35, 38, 45]])
      const graded = { ...dusk, data: grade(dusk, feature.profile).data }
      for (const i of [0, 1]) {
        expect(blockColour(graded, i).chroma).toBeGreaterThan(blockColour(dusk, i).chroma)
      }
    })

    it("blooms around a lamp at night, but not around snow", () => {
      const scene = (background: number, spot: [number, number]) => {
        const size = 200
        const image: Pixels = { data: new Uint8ClampedArray(size * size * 4), width: size, height: size }
        for (let i = 0; i < size * size; i++) {
          const x = i % size
          const y = Math.floor(i / size)
          const inside = Math.hypot(x - 100, y - 100) < spot[0]
          const v = inside ? spot[1] : background
          image.data.set([v, v, v, 255], i * 4)
        }
        const solved = solveGrade(image, feature.profile)
        return buildBaseLayer(image, solved).glow
      }
      const lamp = scene(30, [6, 255])
      expect(lamp && Math.max(...lamp)).toBeGreaterThan(0.02)
      const coatInSnow = scene(250, [40, 25])
      expect(coatInSnow ? Math.max(...coatInSnow) : 0).toBeLessThan(0.005)
    })

    it("keeps a bright yellow shirt yellow, even next to greenery", () => {
      const street = picture([[245, 205, 40], PHONE_GRASS, SKIN[1], GREY, [235, 235, 235], [40, 40, 40]])
      for (const look of STYLES.filter((s) => !["blackout", "noir"].includes(s.id))) {
        const graded = { ...street, data: grade(street, look.profile).data }
        // Pure yellow is 110 degrees in OKLCH; beyond that it turns lime
        expect(blockColour(graded, 0).hue, look.name).toBeLessThan(110)
        expect(blockColour(graded, 0).chroma, look.name).toBeGreaterThan(0.08)
      }
    })

    it("leaves skin natural", () => {
      expect(Math.abs(after(2).hue - before(2).hue)).toBeLessThan(15)
    })
  })

  it("keeps soft gradients smooth under a look with clashing colours", () => {
    // Orange ground under a blue sky: the tint must not flip partway up a cloud
    const desert = measureLook(
      picture([[190, 110, 60], [170, 95, 50], [150, 85, 50], [120, 170, 230], [150, 195, 240]])
    )
    const width = 256
    const cloud: Pixels = { data: new Uint8ClampedArray(width * 64 * 4), width, height: 64 }
    for (let i = 0; i < width * 64; i++) {
      const t = (i % width) / (width - 1)
      cloud.data.set([110 + 120 * t, 116 + 118 * t, 128 + 110 * t, 255], i * 4)
    }
    const { data } = grade(cloud, desert)
    const lab = new Float64Array(3)
    const row = Array.from({ length: width }, (_, x) => {
      const sum = [0, 0]
      for (let y = 16; y < 48; y++) {
        const i = (y * width + x) * 4
        linearToOklab(SRGB_TO_LINEAR[data[i]], SRGB_TO_LINEAR[data[i + 1]], SRGB_TO_LINEAR[data[i + 2]], lab)
        sum[0] += lab[1] / 32
        sum[1] += lab[2] / 32
      }
      return sum
    })
    for (let x = 16; x < width; x++) {
      expect(Math.hypot(row[x][0] - row[x - 16][0], row[x][1] - row[x - 16][1])).toBeLessThan(0.02)
    }
  })

  it("averages the grades of a clip's frames into one valid grade", () => {
    const frames = [picture(SCENE), picture(SCENE, { ev: -1 }), picture(SCENE, { ev: 0.5 })]
    const grades = frames.map((f) => solveGrade(f, WARM_LOOK))
    const clip = averageGrades(grades)
    expect(averageGrades([grades[0]])).toEqual(grades[0])
    const mid = clip.curve.length >> 1
    const values = grades.map((g) => g.curve[mid])
    expect(clip.curve[mid]).toBeGreaterThan(Math.min(...values))
    expect(clip.curve[mid]).toBeLessThan(Math.max(...values))
    for (let i = 1; i < clip.curve.length; i++) {
      expect(clip.curve[i]).toBeGreaterThanOrEqual(clip.curve[i - 1])
    }
  })

  describe("adjustments", () => {
    const photo = picture(SCENE)
    const style = solveGrade(photo, STYLES[0].profile)
    const develop = (grade = IDENTITY) =>
      renderStrip(photo, grade, buildBaseLayer(photo, grade))
    const edited = (changes: Partial<Adjustments>, strength = 1) =>
      develop(applyEdits(style, strength, { ...NO_ADJUSTMENTS, ...changes }))
    const patch = (data: Uint8ClampedArray, i: number) => blockColour({ ...photo, data }, i)

    it("leaves a style alone at full strength, and the photo alone at none", () => {
      expect(applyEdits(style, 1, NO_ADJUSTMENTS)).toBe(style)
      expect(difference(edited({}, 0), photo.data)).toBeLessThan(2)
      const half = difference(edited({}, 0.5), photo.data)
      expect(half).toBeGreaterThan(2)
      expect(half).toBeLessThan(difference(edited({}), photo.data))
    })

    it("moves each control the way its name says", () => {
      const plain = develop(style)
      const grey = patch(plain, 0)
      expect(patch(edited({ light: 0.5 }), 0).L).toBeGreaterThan(grey.L + 0.03)
      expect(patch(edited({ light: -0.5 }), 0).L).toBeLessThan(grey.L - 0.03)
      expect(patch(edited({ warmth: 1 }), 0).b).toBeGreaterThan(grey.b + 0.02)
      expect(patch(edited({ warmth: -1 }), 0).b).toBeLessThan(grey.b - 0.02)
      expect(patch(edited({ colour: 1 }), 2).chroma).toBeGreaterThan(patch(plain, 2).chroma * 1.2)
      expect(patch(edited({ colour: -1 }), 3).chroma).toBeLessThan(0.01)
      expect(patch(edited({ fade: 1 }), 5).L).toBeGreaterThan(patch(plain, 5).L + 0.03)
      expect(patch(edited({ shadows: 1 }), 5).L).toBeGreaterThan(patch(plain, 5).L + 0.03)
      expect(patch(edited({ highlights: -1 }), 4).L).toBeLessThan(patch(plain, 4).L - 0.03)
      const range = (data: Uint8ClampedArray) => patch(data, 4).L - patch(data, 5).L
      expect(range(edited({ contrast: 1 }))).toBeGreaterThan(range(plain))
      expect(range(edited({ contrast: -1 }))).toBeLessThan(range(plain))
    })

    it("never folds tones over, even with everything at its limit", () => {
      for (const v of [-1, 1]) {
        const { lut } = applyEdits(null, 0, {
          ...NO_ADJUSTMENTS, light: v, contrast: v, shadows: v, highlights: v, fade: Math.max(0, v),
        })
        const middle = 33 * (16 + 33 * 16)
        for (let i = 1; i < 33; i++) {
          expect(lut[(middle + i) * 3]).toBeGreaterThanOrEqual(lut[(middle + i - 1) * 3] - 1e-6)
        }
      }
    })

    it("adds grain that is repeatable and does not shift brightness", () => {
      const grainy = edited({ grain: 1 })
      expect(grainy).toEqual(edited({ grain: 1 }))
      expect(difference(grainy, develop(style))).toBeGreaterThan(3)
      expect(Math.abs(patch(grainy, 0).L - patch(develop(style), 0).L)).toBeLessThan(0.01)
    })

    it("makes Noir truly black and white", () => {
      const noir = STYLES.find((s) => s.id === "noir")!
      const data = develop(solveGrade(photo, noir.profile))
      for (let i = 0; i < SCENE.length; i++) expect(patch(data, i).chroma).toBeLessThan(0.012)
    })
  })

  it("renders strips that join up without seams", () => {
    const photo = picture(SCENE)
    const { solved, data } = grade(photo, WARM_LOOK)
    const base = buildBaseLayer(photo, solved)
    const cut = 37
    const at = cut * photo.width * 4
    const strip = (from: number, to: number, height: number) => ({
      data: photo.data.slice(from, to),
      width: photo.width,
      height,
    })
    const top = renderStrip(strip(0, at, cut), solved, base, 1, 0, photo.height)
    const bottom = renderStrip(
      strip(at, photo.data.length, photo.height - cut),
      solved,
      base,
      1,
      cut,
      photo.height
    )
    expect(top).toEqual(data.slice(0, at))
    expect(bottom).toEqual(data.slice(at))
  })

  it("copes with tiny, flat and black images", () => {
    const flat = (width: number, height: number, value: number): Pixels => ({
      data: new Uint8ClampedArray(width * height * 4).fill(value),
      width,
      height,
    })
    for (const photo of [flat(1, 1, 128), flat(3, 200, 0), flat(64, 64, 255)]) {
      const { data } = grade(photo, TEAL_LOOK)
      expect(data.length).toBe(photo.data.length)
    }
    const black = flat(64, 64, 0)
    for (let i = 3; i < black.data.length; i += 4) black.data[i] = 255
    expect(Math.max(...grade(black, WARM_LOOK).data.filter((_, i) => i % 4 !== 3))).toBeLessThan(16)
  })
})
