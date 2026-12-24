/**
 * Finds the light sources in a picture, which is where bloom comes from. Broad
 * bright areas such as clouds, snow or white walls are not light sources.
 */
import { clamp, smoothstep } from "./analysis"
import type { Gains, Proxy } from "./analysis"
import { linearToOklab } from "./oklab"

export function boxBlur(src: Float32Array, width: number, height: number, r: number) {
  const tmp = new Float32Array(src.length)
  const out = new Float32Array(src.length)
  for (let y = 0; y < height; y++) {
    const row = y * width
    let sum = 0
    for (let x = 0; x < Math.min(r, width); x++) sum += src[row + x]
    for (let x = 0; x < width; x++) {
      if (x + r < width) sum += src[row + x + r]
      if (x - r - 1 >= 0) sum -= src[row + x - r - 1]
      tmp[row + x] = sum / (Math.min(width - 1, x + r) - Math.max(0, x - r) + 1)
    }
  }
  for (let x = 0; x < width; x++) {
    let sum = 0
    for (let y = 0; y < Math.min(r, height); y++) sum += tmp[y * width + x]
    for (let y = 0; y < height; y++) {
      if (y + r < height) sum += tmp[(y + r) * width + x]
      if (y - r - 1 >= 0) sum -= tmp[(y - r - 1) * width + x]
      out[y * width + x] =
        sum / (Math.min(height - 1, y + r) - Math.max(0, y - r) + 1)
    }
  }
  return out
}

/** Bilinear resize of one channel of an interleaved image */
export function resize(
  src: Float32Array,
  channels: number,
  channel: number,
  width: number,
  height: number,
  w: number,
  h: number
): Float32Array {
  const out = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    const sy = clamp(((y + 0.5) * height) / h - 0.5, 0, height - 1)
    const y0 = sy | 0
    const y1 = Math.min(height - 1, y0 + 1)
    const fy = sy - y0
    for (let x = 0; x < w; x++) {
      const sx = clamp(((x + 0.5) * width) / w - 0.5, 0, width - 1)
      const x0 = sx | 0
      const x1 = Math.min(width - 1, x0 + 1)
      const fx = sx - x0
      const at = (yy: number, xx: number) => src[(yy * width + xx) * channels + channel]
      out[y * w + x] =
        (at(y0, x0) * (1 - fx) + at(y0, x1) * fx) * (1 - fy) +
        (at(y1, x0) * (1 - fx) + at(y1, x1) * fx) * fy
    }
  }
  return out
}

/** How much each spot shines, 0-1, at half the proxy's size since bloom is soft */
export function findLights({ rgb, width, height }: Proxy, [gr, gg, gb]: Gains) {
  const w = Math.max(1, width >> 1)
  const h = Math.max(1, height >> 1)
  const size = Math.max(w, h)
  const blur = (src: Float32Array, f: number) => {
    const r = Math.max(1, Math.round(size * f))
    let out = src
    for (let pass = 0; pass < 3; pass++) out = boxBlur(out, w, h, r)
    return out
  }
  const colour = [0, 1, 2].map((c) => resize(rgb, 3, c, width, height, w, h))
  const lightness = new Float32Array(w * h)
  const lab = new Float32Array(3)
  for (let i = 0; i < lightness.length; i++) {
    linearToOklab(colour[0][i] * gr, colour[1][i] * gg, colour[2][i] * gb, lab)
    lightness[i] = lab[0]
  }
  const around = blur(lightness, 0.04)
  const surroundings = blur(lightness, 0.09)
  const lights = lightness.map(
    (L, i) =>
      smoothstep(0.78, 0.95, L) *
      smoothstep(0.14, 0.38, L - around[i]) *
      // A lamp shines out of a darker scene; snow or a white dress does not
      (1 - smoothstep(0.5, 0.68, surroundings[i]))
  )
  return { lights, colour, blur, width: w, height: h }
}

/**
 * Whether bloom suits a picture, 0-1. Real lamps are few. Many scattered bright
 * spots are sunlit leaves or water, where bloom would only look like haze.
 */
export function lampAmount(proxy: Proxy, gains: Gains): number {
  const { lights } = findLights(proxy, gains)
  const share = lights.reduce((sum, light) => sum + light, 0) / lights.length
  return 1 - smoothstep(0.008, 0.035, share)
}
