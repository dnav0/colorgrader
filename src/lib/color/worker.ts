/**
 * Web Worker for SOT color transfer processing
 *
 * Runs the Sliced Optimal Transport algorithm off the main thread
 * to prevent UI blocking during heavy pixel operations.
 *
 * Uses transferable ArrayBuffers for zero-copy data passing.
 */
import { transferColor } from "./transfer"

/**
 * Input message to the worker
 */
export interface WorkerInput {
  /** Source image pixels (RGBA) */
  sourceBuffer: ArrayBuffer
  /** Source image width */
  sourceWidth: number
  /** Source image height */
  sourceHeight: number
  /** Reference image pixels (RGBA) */
  refBuffer: ArrayBuffer
  /** Reference image width */
  refWidth: number
  /** Reference image height */
  refHeight: number
  /** Transfer intensity (0-1) */
  intensity: number
  /** Number of SOT slices (optional, default 64) */
  sliceCount?: number
}

/**
 * Output message from the worker
 */
export interface WorkerOutput {
  /** Processed pixels (RGBA) */
  buffer: ArrayBuffer
}

self.onmessage = (e: MessageEvent<WorkerInput>) => {
  const {
    sourceBuffer,
    sourceWidth,
    sourceHeight,
    refBuffer,
    refWidth,
    refHeight,
    intensity,
    sliceCount = 64,
  } = e.data

  // Wrap buffers as typed arrays
  const sourcePixels = new Uint8ClampedArray(sourceBuffer)
  const refPixels = new Uint8ClampedArray(refBuffer)

  // Apply SOT color transfer
  const resultPixels = transferColor(
    sourcePixels,
    sourceWidth,
    sourceHeight,
    refPixels,
    refWidth,
    refHeight,
    intensity,
    sliceCount
  )

  // Transfer result back to main thread (zero-copy)
  const resultBuffer = resultPixels.buffer as ArrayBuffer
  const message: WorkerOutput = { buffer: resultBuffer }
  ;(self as unknown as Worker).postMessage(message, [resultBuffer])
}
