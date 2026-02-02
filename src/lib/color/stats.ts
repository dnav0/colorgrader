/**
 * Color statistics computation for OKLab color space
 *
 * @deprecated This module is deprecated. The SOT (Sliced Optimal Transport)
 * color transfer algorithm no longer uses mean/std statistics. Instead, it
 * operates directly on the full pixel distributions for superior results.
 *
 * This module is kept for backward compatibility with existing reference
 * looks data that may contain pre-computed statistics.
 */
import { rgbToOklab, type OklabColor } from "./oklab"

/**
 * Color statistics for an image in OKLab space
 *
 * @deprecated SOT color transfer uses full pixel distributions instead
 * of summary statistics. This interface is kept for backward compatibility.
 */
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
 * @deprecated SOT color transfer no longer uses these statistics.
 * This function is kept for backward compatibility only.
 *
 * @param imageData ImageData from canvas context
 * @returns Color statistics in OKLab space
 */
export function computeColorStats(imageData: ImageData): ColorStats {
  const { data } = imageData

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
