/** Opens photos and clips into one shape the editor can work with. */
import { toPixels } from "@/lib/color"
import { isGpuGradingSupported } from "@/lib/color/gpu"
import type { Pixels } from "@/lib/color"

export interface Media {
  id: number
  kind: "photo" | "video"
  file: File
  url: string
  /** Size of the saved result */
  width: number
  height: number
  /** Small copies for working out grades: one for a photo, several for a clip */
  samples: Pixels[]
  /** Screen-sized copy of a photo; clips play from `url` instead */
  preview: HTMLCanvasElement | null
  /** Clips only: recorded in HDR, saved in standard range */
  isHdr: boolean
}

/** An error whose message is written for the user */
export class MediaError extends Error {}

const PREVIEW_SIZE = 1800
const SAMPLE_SIZE = 640
const MAX_MEGAPIXELS = 64

/** iOS Safari refuses to create canvases above 16.7 megapixels */
const isIOS =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes("Mac") && navigator.maxTouchPoints > 1)
const MAX_SAVED_PIXELS = isIOS ? 4096 * 4096 : MAX_MEGAPIXELS * 1e6

let nextId = 1

function draw(source: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  const context = canvas.getContext("2d", { willReadFrequently: true })
  if (!context) throw new Error("Could not get canvas context")
  context.imageSmoothingQuality = "high"
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

const readPixels = (canvas: HTMLCanvasElement): Pixels =>
  toPixels(canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height))

async function decodePhoto(url: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.src = url
  try {
    await image.decode()
  } catch {
    throw new MediaError("This photo couldn't be opened. Try a JPG or PNG.")
  }
  if (image.naturalWidth * image.naturalHeight > MAX_MEGAPIXELS * 1e6) {
    throw new MediaError(`This photo is over ${MAX_MEGAPIXELS} megapixels, which is too large to edit here.`)
  }
  return image
}

export async function openMedia(file: File): Promise<Media> {
  const url = URL.createObjectURL(file)
  try {
    if (file.type.startsWith("video/")) {
      if (!isGpuGradingSupported()) {
        throw new MediaError("This browser can't grade video. Try the latest Chrome.")
      }
      const { openClip } = await import("@/lib/video")
      const { info, frames } = await openClip(file).done
      return { id: nextId++, kind: "video", file, url, ...info, samples: frames, preview: null }
    }
    if (!file.type.startsWith("image/")) {
      throw new MediaError("That file isn't a photo or a video.")
    }
    const image = await decodePhoto(url)
    const { naturalWidth: w, naturalHeight: h } = image
    const fit = (size: number) => Math.min(1, size / Math.max(w, h))
    const preview = draw(image, w * fit(PREVIEW_SIZE), h * fit(PREVIEW_SIZE))
    const sample = readPixels(draw(preview, w * fit(SAMPLE_SIZE), h * fit(SAMPLE_SIZE)))
    const saved = Math.min(1, Math.sqrt(MAX_SAVED_PIXELS / (w * h)))
    return {
      id: nextId++,
      kind: "photo",
      file,
      url,
      width: Math.round(w * saved),
      height: Math.round(h * saved),
      samples: [sample],
      preview,
      isHdr: false,
    }
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error
  }
}

/** The original photo at the size it will be saved */
export async function drawFullSize(media: Media): Promise<HTMLCanvasElement> {
  return draw(await decodePhoto(media.url), media.width, media.height)
}

/** Any picture as small pixels, for measuring its look */
export async function readReference(file: Blob): Promise<Pixels> {
  const url = URL.createObjectURL(file)
  try {
    const image = await decodePhoto(url)
    const scale = Math.min(1, SAMPLE_SIZE / Math.max(image.naturalWidth, image.naturalHeight))
    return readPixels(draw(image, image.naturalWidth * scale, image.naturalHeight * scale))
  } finally {
    URL.revokeObjectURL(url)
  }
}
