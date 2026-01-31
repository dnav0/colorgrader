/**
 * Color processing library
 * OKLab-based color matching and transfer utilities
 */

// OKLab conversion utilities
export { rgbToOklab, oklabToRgb } from "./oklab"
export type { OklabColor, RgbColor } from "./oklab"

// Color statistics
export { computeColorStats } from "./stats"
export type { ColorStats } from "./stats"

// Color transfer algorithm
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
 * Process image with color transfer in a web worker
 * @param imageData Source image data
 * @param refStats Reference image color statistics
 * @param intensity Transfer intensity (0-1)
 * @returns Promise resolving to processed ImageData
 */
export function processImageInWorker(
  imageData: ImageData,
  refStats: import("./stats").ColorStats,
  intensity: number
): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const worker = createColorWorker()

    worker.onmessage = (e: MessageEvent<{ buffer: ArrayBuffer }>) => {
      const newData = new Uint8ClampedArray(e.data.buffer)
      const result = new ImageData(newData, imageData.width, imageData.height)
      worker.terminate()
      resolve(result)
    }

    worker.onerror = (error) => {
      worker.terminate()
      reject(error)
    }

    // Clone buffer for transfer (original remains usable)
    const buffer = imageData.data.buffer.slice(0)

    worker.postMessage(
      {
        buffer,
        width: imageData.width,
        height: imageData.height,
        refStats,
        intensity,
      },
      [buffer]
    )
  })
}
