/**
 * Web Worker for color transfer processing
 * Runs heavy pixel operations off the main thread
 */
import { computeColorStats, type ColorStats } from "./stats"
import { transferColor } from "./transfer"

export interface WorkerInput {
  buffer: ArrayBuffer
  width: number
  height: number
  refStats: ColorStats
  intensity: number
}

export interface WorkerOutput {
  buffer: ArrayBuffer
}

self.onmessage = (e: MessageEvent<WorkerInput>) => {
  const { buffer, width, height, refStats, intensity } = e.data

  // Create pixel array from transferred buffer
  const pixels = new Uint8ClampedArray(buffer)

  // Compute source image statistics
  const imageData = new ImageData(pixels, width, height)
  const sourceStats = computeColorStats(imageData)

  // Apply color transfer
  const resultPixels = transferColor(pixels, sourceStats, refStats, intensity)

  // Transfer result back to main thread (zero-copy)
  const resultBuffer = resultPixels.buffer as ArrayBuffer
  const message: WorkerOutput = { buffer: resultBuffer }
  ;(self as unknown as Worker).postMessage(message, [resultBuffer])
}
