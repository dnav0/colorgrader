/**
 * Color processing library
 *
 * OKLab-based color matching using Sliced Optimal Transport (SOT)
 * for S-tier perceptual quality with preserved shadow detail.
 */

// OKLab conversion utilities
export { rgbToOklab, oklabToRgb, oklabToRgbSoft } from "./oklab"
export type { OklabColor, RgbColor } from "./oklab"

// Color statistics (deprecated - kept for backward compatibility)
export { computeColorStats } from "./stats"
export type { ColorStats } from "./stats"

// SOT color transfer algorithm
export { transferColor } from "./transfer"

// Worker types for external use
export type { WorkerInput, WorkerOutput } from "./worker"

/**
 * Create a color transfer worker
 * Uses Vite's worker syntax for proper bundling
 */
export function createColorWorker(): Worker {
  return new Worker(new URL("./worker.ts", import.meta.url), { type: "module" })
}

/**
 * Process image with SOT color transfer in a web worker
 *
 * Uses Sliced Optimal Transport for superior color matching:
 * - No Gaussian distribution assumptions
 * - Preserves shadow detail and texture
 * - Natural skin tone handling
 *
 * @param sourceImageData Source image data from canvas
 * @param refImageData Reference image data (the "look" to match)
 * @param intensity Transfer intensity (0-1, where 0 = original, 1 = full transfer)
 * @param sliceCount Number of SOT slices (default 64, more = better quality but slower)
 * @returns Promise resolving to processed ImageData
 */
export function processImageInWorker(
  sourceImageData: ImageData,
  refImageData: ImageData,
  intensity: number,
  sliceCount: number = 64
): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const worker = createColorWorker()

    worker.onmessage = (e: MessageEvent<{ buffer: ArrayBuffer }>) => {
      const newData = new Uint8ClampedArray(e.data.buffer)
      const result = new ImageData(
        newData,
        sourceImageData.width,
        sourceImageData.height
      )
      worker.terminate()
      resolve(result)
    }

    worker.onerror = (error) => {
      worker.terminate()
      reject(error)
    }

    // Clone buffers for transfer (originals remain usable)
    const sourceBuffer = sourceImageData.data.buffer.slice(0)
    const refBuffer = refImageData.data.buffer.slice(0)

    worker.postMessage(
      {
        sourceBuffer,
        sourceWidth: sourceImageData.width,
        sourceHeight: sourceImageData.height,
        refBuffer,
        refWidth: refImageData.width,
        refHeight: refImageData.height,
        intensity,
        sliceCount,
      },
      [sourceBuffer, refBuffer]
    )
  })
}
