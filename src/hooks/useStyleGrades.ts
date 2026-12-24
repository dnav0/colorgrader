import { useEffect, useState } from "react"
import type { Style } from "@/data/styles"
import { develop, solveGrade } from "@/lib/color"
import type { Grade, Pixels } from "@/lib/color"
import type { Media } from "@/lib/media"

export interface StyleResult {
  /** The user's own picture in this style */
  thumb?: ImageData
  /** Grade for the whole photo or clip */
  grade?: Grade
}

const THUMB = { width: 144, height: 180 }

/** Centre crop of a picture at thumbnail size */
function cropThumb({ data, width, height }: Pixels): Pixels {
  const source = new OffscreenCanvas(width, height)
  source.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0)
  const canvas = new OffscreenCanvas(THUMB.width, THUMB.height)
  const context = canvas.getContext("2d")!
  const scale = Math.max(THUMB.width / width, THUMB.height / height)
  const w = width * scale
  const h = height * scale
  context.imageSmoothingQuality = "high"
  context.drawImage(source, (THUMB.width - w) / 2, (THUMB.height - h) / 2, w, h)
  const image = context.getImageData(0, 0, THUMB.width, THUMB.height)
  return { data: image.data as Uint8ClampedArray, ...THUMB }
}

/**
 * Works out every style for the open picture, so choosing one is instant and each
 * tile shows the user's own photo. A clip's styles are finished when chosen,
 * since they look at several frames.
 */
export function useStyleGrades(media: Media, styles: Style[], selectedId: string | null) {
  const [results, setResults] = useState<Record<string, StyleResult>>({})
  const [original, setOriginal] = useState<ImageData | null>(null)

  useEffect(() => {
    let cancelled = false
    const merge = (id: string, result: StyleResult) => {
      if (!cancelled) setResults((all) => ({ ...all, [id]: { ...all[id], ...result } }))
    }
    const middle = media.samples[media.samples.length >> 1]
    const crop = cropThumb(middle)
    void Promise.resolve().then(() => {
      if (!cancelled) {
        setOriginal(new ImageData(new Uint8ClampedArray(crop.data), crop.width, crop.height))
      }
    })
    for (const style of styles) {
      solveGrade(middle, style.profile)
        .then(async (grade) => {
          if (media.samples.length === 1) merge(style.id, { grade })
          merge(style.id, { thumb: await develop(crop, grade) })
        })
        .catch((error) => console.error(`Could not prepare ${style.name}:`, error))
    }
    return () => {
      cancelled = true
    }
  }, [media, styles])

  const selected = styles.find((s) => s.id === selectedId)
  const needsClipGrade = !!selected && media.kind === "video" && !results[selected.id]?.grade
  useEffect(() => {
    if (!needsClipGrade || !selected) return
    let cancelled = false
    import("@/lib/video")
      .then(({ solveClip }) => solveClip(media.samples, selected.profile))
      .then((grade) => {
        if (!cancelled) {
          setResults((all) => ({ ...all, [selected.id]: { ...all[selected.id], grade } }))
        }
      })
      .catch((error) => console.error(`Could not apply ${selected.name}:`, error))
    return () => {
      cancelled = true
    }
  }, [media, selected, needsClipGrade])

  return { results, original }
}
