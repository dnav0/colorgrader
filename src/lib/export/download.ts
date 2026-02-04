/**
 * Export utilities for image download
 * Uses native Canvas API with toBlob for memory efficiency
 */

import type { CropPreset } from "./presets"

/**
 * Export options for image download
 */
export interface ExportOptions {
  /** Image format */
  format: "png" | "jpeg"
  /** Quality for JPEG (0-100, default 92) */
  quality?: number
  /** Optional crop preset */
  preset?: CropPreset
}

/**
 * Crop a canvas to a specific aspect ratio from center
 * @param sourceCanvas Source canvas with the image
 * @param targetWidth Target width in pixels
 * @param targetHeight Target height in pixels
 * @returns New canvas with cropped image
 */
export function cropToAspect(
  sourceCanvas: HTMLCanvasElement,
  targetWidth: number,
  targetHeight: number
): HTMLCanvasElement {
  const srcWidth = sourceCanvas.width
  const srcHeight = sourceCanvas.height

  // Calculate the source crop dimensions to maintain aspect ratio
  const targetRatio = targetWidth / targetHeight
  const srcRatio = srcWidth / srcHeight

  let cropWidth: number
  let cropHeight: number
  let cropX: number
  let cropY: number

  if (srcRatio > targetRatio) {
    // Source is wider - crop sides
    cropHeight = srcHeight
    cropWidth = srcHeight * targetRatio
    cropX = (srcWidth - cropWidth) / 2
    cropY = 0
  } else {
    // Source is taller - crop top/bottom
    cropWidth = srcWidth
    cropHeight = srcWidth / targetRatio
    cropX = 0
    cropY = (srcHeight - cropHeight) / 2
  }

  // Create output canvas at target dimensions
  const outputCanvas = document.createElement("canvas")
  outputCanvas.width = targetWidth
  outputCanvas.height = targetHeight

  const ctx = outputCanvas.getContext("2d")
  if (!ctx) {
    throw new Error("Could not get canvas context")
  }

  // Draw cropped and scaled image
  ctx.drawImage(
    sourceCanvas,
    cropX,
    cropY,
    cropWidth,
    cropHeight,
    0,
    0,
    targetWidth,
    targetHeight
  )

  return outputCanvas
}

/**
 * Export image from canvas as downloadable file
 *
 * Features:
 * - Supports PNG (lossless) and JPEG (compressed)
 * - Optional quality setting for JPEG (0-100)
 * - Optional crop preset for IG formats
 * - Memory-safe with immediate URL cleanup
 *
 * @param canvas Source canvas with the image
 * @param options Export options
 */
export async function exportImage(
  canvas: HTMLCanvasElement,
  options: ExportOptions
): Promise<void> {
  const { format, quality = 92, preset } = options

  // Apply crop preset if specified
  let exportCanvas = canvas
  if (preset) {
    exportCanvas = cropToAspect(canvas, preset.width, preset.height)
  }

  // Determine MIME type
  const mimeType = format === "jpeg" ? "image/jpeg" : "image/png"

  return new Promise((resolve, reject) => {
    exportCanvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Failed to create image blob"))
          return
        }

        // Create download link
        const url = URL.createObjectURL(blob)
        const link = document.createElement("a")
        link.href = url
        link.download = `colorgrader-${preset?.id || "custom"}-${Date.now()}.${format}`

        // Trigger download
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)

        // CRITICAL: Revoke object URL immediately to prevent memory leaks
        URL.revokeObjectURL(url)

        resolve()
      },
      mimeType,
      // Quality is 0-1 for toBlob, convert from 0-100
      format === "jpeg" ? quality / 100 : undefined
    )
  })
}
