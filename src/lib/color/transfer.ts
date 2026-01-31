/**
 * Reinhard-style color transfer algorithm in OKLab space
 * Transfers color characteristics from a reference image to a source image
 */
import { rgbToOklab, oklabToRgb } from "./oklab"
import type { ColorStats } from "./stats"

/** Maximum ratio for std deviation scaling to prevent over-saturation */
const MAX_STD_RATIO = 2.0

/**
 * Apply Reinhard color transfer from reference to source pixels
 *
 * Formula per channel:
 *   newValue = (pixelValue - sourceMean) * (refStd / sourceStd) + refMean
 *   finalValue = originalValue + (newValue - originalValue) * intensity
 *
 * @param sourcePixels Source image pixel data (Uint8ClampedArray from ImageData)
 * @param sourceStats Color statistics of the source image
 * @param refStats Color statistics of the reference image
 * @param intensity Blend intensity (0 = original, 1 = full transfer)
 * @returns New pixel data with transferred colors
 */
export function transferColor(
  sourcePixels: Uint8ClampedArray,
  sourceStats: ColorStats,
  refStats: ColorStats,
  intensity: number
): Uint8ClampedArray {
  const result = new Uint8ClampedArray(sourcePixels.length)

  // Pre-compute std ratios with clamping to prevent over-saturation
  const ratioL =
    sourceStats.stdL > 0
      ? Math.min(refStats.stdL / sourceStats.stdL, MAX_STD_RATIO)
      : 1
  const ratioA =
    sourceStats.stdA > 0
      ? Math.min(refStats.stdA / sourceStats.stdA, MAX_STD_RATIO)
      : 1
  const ratioB =
    sourceStats.stdB > 0
      ? Math.min(refStats.stdB / sourceStats.stdB, MAX_STD_RATIO)
      : 1

  for (let i = 0; i < sourcePixels.length; i += 4) {
    const alpha = sourcePixels[i + 3]

    // Preserve alpha channel unchanged
    result[i + 3] = alpha

    // Skip fully transparent pixels
    if (alpha === 0) {
      result[i] = sourcePixels[i]
      result[i + 1] = sourcePixels[i + 1]
      result[i + 2] = sourcePixels[i + 2]
      continue
    }

    // Convert to OKLab
    const lab = rgbToOklab(sourcePixels[i], sourcePixels[i + 1], sourcePixels[i + 2])

    // Apply Reinhard transfer formula
    let newL = (lab.l - sourceStats.meanL) * ratioL + refStats.meanL
    let newA = (lab.a - sourceStats.meanA) * ratioA + refStats.meanA
    let newB = (lab.b - sourceStats.meanB) * ratioB + refStats.meanB

    // Apply intensity blend
    newL = lab.l + (newL - lab.l) * intensity
    newA = lab.a + (newA - lab.a) * intensity
    newB = lab.b + (newB - lab.b) * intensity

    // Convert back to RGB
    const rgb = oklabToRgb(newL, newA, newB)

    result[i] = rgb.r
    result[i + 1] = rgb.g
    result[i + 2] = rgb.b
  }

  return result
}
