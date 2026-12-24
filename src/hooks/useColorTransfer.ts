import { useState, useCallback, useEffect, useRef } from "react"
import { designLook, measureLook, renderGrade, solveGrade, warmUp } from "@/lib/color"
import type { Profile, SolvedGrade } from "@/lib/color"
import type { ReferenceLook } from "@/data/reference-looks"
import { loadReferenceImageData } from "@/data/reference-looks"

/** Longest side of the on-screen preview */
const PREVIEW_SIZE = 1600

const DEFAULT_INTENSITY = 75

/** iOS Safari refuses to create canvases above 16.7 megapixels */
const isIOS =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes("Mac") && navigator.maxTouchPoints > 1)
const MAX_EXPORT_PIXELS = isIOS ? 4096 * 4096 : Infinity

interface GradedPreview {
  sourceUrl: string
  lookId: string
  /** The photo at full intensity; the UI blends it over the original */
  canvas: HTMLCanvasElement
  solved: SolvedGrade
  /** Size of the exported image */
  exportSize: { width: number; height: number }
}

interface UseColorTransferReturn {
  /** Currently selected reference look */
  selectedLook: ReferenceLook | null
  /** Strength of the grade (0-100) */
  intensity: number
  /** Preview graded at full strength, null until one is ready */
  gradedCanvas: HTMLCanvasElement | null
  /** Pixel size of the exported image, null until a grade is ready */
  exportSize: { width: number; height: number } | null
  /** Whether a grade is being prepared */
  isProcessing: boolean
  /** Select a reference look */
  selectLook: (look: ReferenceLook) => void
  /** Update the strength of the grade */
  setIntensity: (value: number) => void
  /** Reset to initial state */
  reset: () => void
  /** Render the graded photo at full resolution */
  renderFullSize: () => Promise<HTMLCanvasElement>
}

const lookProfiles = new Map<string, Promise<Profile>>()

/** Each look is measured once per session */
function getLookProfile(look: ReferenceLook): Promise<Profile> {
  let profile = lookProfiles.get(look.id)
  if (!profile) {
    profile = look.design
      ? Promise.resolve(designLook(look.design))
      : loadReferenceImageData(look).then(measureLook)
    profile.catch(() => lookProfiles.delete(look.id))
    lookProfiles.set(look.id, profile)
  }
  return profile
}

function drawScaled(img: HTMLImageElement, scale: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
  const ctx = canvas.getContext("2d", { willReadFrequently: true })
  if (!ctx) throw new Error("Could not get canvas context")
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas
}

async function decode(url: string): Promise<HTMLImageElement> {
  const img = new Image()
  img.src = url
  await img.decode()
  return img
}

interface Photo {
  url: string
  img: Promise<HTMLImageElement>
  /** Preview-sized copy */
  preview: Promise<HTMLCanvasElement>
}

function openPhoto(url: string): Photo {
  const img = decode(url)
  const preview = img.then((i) =>
    drawScaled(i, Math.min(1, PREVIEW_SIZE / Math.max(i.naturalWidth, i.naturalHeight)))
  )
  // Failures are reported when a look is applied
  preview.catch(() => {})
  return { url, img, preview }
}

const exportScale = (img: HTMLImageElement) =>
  Math.min(1, Math.sqrt(MAX_EXPORT_PIXELS / (img.naturalWidth * img.naturalHeight)))

/**
 * Manages the selected look and the graded result.
 *
 * Choosing a look solves the grade once on a preview-sized copy. Changing the
 * intensity costs nothing, because it only blends the preview over the original.
 * The full-resolution image is rendered on export, from the same solved grade.
 */
export function useColorTransfer(sourceImageUrl: string | null): UseColorTransferReturn {
  const [selectedLook, setSelectedLook] = useState<ReferenceLook | null>(null)
  const [chosenIntensity, setIntensity] = useState<number | null>(null)
  const intensity = chosenIntensity ?? selectedLook?.defaultIntensity ?? DEFAULT_INTENSITY
  const [result, setResult] = useState<GradedPreview | null>(null)
  const [failure, setFailure] = useState<{ sourceUrl: string; lookId: string } | null>(null)
  const photoRef = useRef<Photo | null>(null)

  // Get ready while the user is still choosing a look
  useEffect(() => {
    if (!sourceImageUrl) return
    warmUp()
    photoRef.current = openPhoto(sourceImageUrl)
  }, [sourceImageUrl])

  useEffect(() => {
    const opened = photoRef.current
    if (!sourceImageUrl || !selectedLook || opened?.url !== sourceImageUrl) return
    let cancelled = false

    const run = async () => {
      const { img, preview } = opened
      try {
        const [photo, source, look] = await Promise.all([img, preview, getLookProfile(selectedLook)])
        if (cancelled) return
        const pixels = source.getContext("2d")!.getImageData(0, 0, source.width, source.height)
        const solved = await solveGrade(pixels, look)
        if (cancelled) return
        const canvas = await renderGrade(source, solved, 1)
        if (cancelled) return
        const scale = exportScale(photo)
        setResult({
          sourceUrl: sourceImageUrl,
          lookId: selectedLook.id,
          canvas,
          solved,
          exportSize: {
            width: Math.round(photo.naturalWidth * scale),
            height: Math.round(photo.naturalHeight * scale),
          },
        })
        setFailure(null)
      } catch (error) {
        if (cancelled) return
        console.error("Colour grading failed:", error)
        setFailure({ sourceUrl: sourceImageUrl, lookId: selectedLook.id })
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [sourceImageUrl, selectedLook])

  // While a new look is prepared, the previous grade of the same photo stays up
  const current = result && result.sourceUrl === sourceImageUrl ? result : null
  const isSettled = (x: { sourceUrl: string; lookId: string } | null) =>
    x !== null && x.sourceUrl === sourceImageUrl && x.lookId === selectedLook?.id
  const isProcessing =
    sourceImageUrl !== null && selectedLook !== null && !isSettled(result) && !isSettled(failure)

  const reset = useCallback(() => {
    photoRef.current = null
    setSelectedLook(null)
    setIntensity(null)
    setResult(null)
    setFailure(null)
  }, [])

  const renderFullSize = useCallback(async () => {
    if (!current || photoRef.current?.url !== current.sourceUrl) {
      throw new Error("No graded image to export")
    }
    const img = await photoRef.current.img
    return renderGrade(drawScaled(img, exportScale(img)), current.solved, intensity / 100)
  }, [current, intensity])

  return {
    selectedLook,
    intensity,
    gradedCanvas: current?.canvas ?? null,
    exportSize: current?.exportSize ?? null,
    isProcessing,
    selectLook: setSelectedLook,
    setIntensity,
    reset,
    renderFullSize,
  }
}
