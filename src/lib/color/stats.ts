/**
 * Color statistics computation for OKLab color space
 */
import { rgbToOklab, type OklabColor } from "./oklab"

/** Color statistics for an image in OKLab space */
export interface ColorStats {
  meanL: number
  meanA: number
  meanB: number
  stdL: number
  stdA: number
  stdB: number
}

/**
 * Compute color statistics (mean and std deviation) for an image in OKLab space
 * Uses two-pass algorithm: first pass for mean, second for standard deviation
 *
 * @param imageData ImageData from canvas context
 * @returns Color statistics in OKLab space
 */
export function computeColorStats(imageData: ImageData): ColorStats {
  const { data } = imageData
  const pixelCount = data.length / 4

  // First pass: compute means and collect OKLab values
  let sumL = 0
  let sumA = 0
  let sumB = 0
  let validPixelCount = 0

  const labValues: OklabColor[] = []

  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3]

    // Skip fully transparent pixels
    if (alpha === 0) {
      continue
    }

    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]

    const lab = rgbToOklab(r, g, b)
    labValues.push(lab)

    sumL += lab.l
    sumA += lab.a
    sumB += lab.b
    validPixelCount++
  }

  // Handle edge case of all transparent image
  if (validPixelCount === 0) {
    return {
      meanL: 0,
      meanA: 0,
      meanB: 0,
      stdL: 0,
      stdA: 0,
      stdB: 0,
    }
  }

  const meanL = sumL / validPixelCount
  const meanA = sumA / validPixelCount
  const meanB = sumB / validPixelCount

  // Second pass: compute variance
  let varL = 0
  let varA = 0
  let varB = 0

  for (const lab of labValues) {
    varL += (lab.l - meanL) ** 2
    varA += (lab.a - meanA) ** 2
    varB += (lab.b - meanB) ** 2
  }

  return {
    meanL,
    meanA,
    meanB,
    stdL: Math.sqrt(varL / validPixelCount),
    stdA: Math.sqrt(varA / validPixelCount),
    stdB: Math.sqrt(varB / validPixelCount),
  }
}
