/**
 * Sliced Optimal Transport (SOT) color transfer in OKLab space
 *
 * Theory: Approximates 3D Optimal Transport by averaging 1D OT solutions
 * across random projection directions. Each 1D OT is solved via sorting:
 * sorted source ranks map to sorted reference ranks.
 *
 * Reference: Bonneel et al. 2015 "Sliced and Radon Wasserstein Barycenters"
 *
 * Advantages over Reinhard/Histogram Matching:
 * - No Gaussian distribution assumption
 * - Preserves full distribution structure (better shadow handling)
 * - Optimal transport minimizes perceptual distance (Wasserstein)
 *
 * Dark background handling:
 * - Pre-transfer bilateral filter denoises shadows (L<0.2) without blurring edges
 * - Adaptive displacement clamping reduces amplification in dark regions
 * - Post-transfer guided filter smooths patches in shadows (L<0.3)
 * - Lanczos-3 upsampling reduces aliasing artifacts in darks
 *
 * Complexity: O(k × n log n) where k = slices, n = pixels
 */
import { rgbToOklab, oklabToRgbSoft } from "./oklab"

// ============================================================================
// SOT PARAMETERS
// ============================================================================

/** Number of random projection directions (64 gives good quality/speed balance) */
const DEFAULT_SLICE_COUNT = 64

/** Maximum dimension for SOT computation (downsample larger images) */
const DOWNSAMPLE_MAX = 512

/** Apply shadow lift if mean luminance is below this threshold */
const SHADOW_LIFT_THRESHOLD = 0.25

/** Amount to boost shadows (2.5% lift in darkest regions) */
const SHADOW_LIFT_AMOUNT = 0.025

/** Unsharp mask strength on L channel (subtle edge enhancement) */
const UNSHARP_STRENGTH = 0.12

// ============================================================================
// SHADOW NOISE REDUCTION PARAMETERS
// ============================================================================

/** Bilateral filter spatial sigma (kernel spread) */
const BILATERAL_SIGMA_S = 2.0

/** Bilateral filter range sigma (intensity tolerance) */
const BILATERAL_SIGMA_R = 0.05

/** Luminance threshold for pre-transfer shadow denoise */
const SHADOW_DENOISE_THRESHOLD = 0.2

/** Guided filter radius for post-transfer smoothing */
const GUIDED_FILTER_RADIUS = 3

/** Guided filter regularization (lower = more smoothing) */
const GUIDED_FILTER_EPS = 0.004

/** Luminance threshold for post-transfer dark smoothing */
const DARK_SMOOTHING_THRESHOLD = 0.3

/** Displacement multiplier for low-L regions (reduces amplification) */
const LOW_L_DISPLACEMENT_FACTOR = 0.7

/** Luminance threshold for adaptive displacement clamping */
const LOW_L_THRESHOLD = 0.25

// ============================================================================
// RANDOM NUMBER GENERATION
// ============================================================================

/**
 * Generate random unit vector on sphere using Marsaglia's method
 *
 * Algorithm: Generate uniform points in [-1,1]² unit disk via rejection,
 * then map to sphere. No trig functions needed.
 *
 * @returns [x, y, z] unit vector uniformly distributed on S²
 */
function randomUnitVector(): [number, number, number] {
  let x: number, y: number, s: number
  do {
    x = Math.random() * 2 - 1
    y = Math.random() * 2 - 1
    s = x * x + y * y
  } while (s >= 1 || s === 0)

  const z = 1 - 2 * s
  const r = 2 * Math.sqrt(1 - s)
  return [x * r, y * r, z]
}

// ============================================================================
// IMAGE CONVERSION UTILITIES
// ============================================================================

/**
 * Convert RGBA pixels to interleaved OKLab Float32Array
 *
 * @param pixels RGBA Uint8ClampedArray
 * @returns Float32Array of [L, a, b, L, a, b, ...]
 */
function rgbaToOklabArray(pixels: Uint8ClampedArray): Float32Array {
  const pixelCount = pixels.length / 4
  const oklab = new Float32Array(pixelCount * 3)

  for (let i = 0; i < pixelCount; i++) {
    const ri = i * 4
    const oi = i * 3
    const lab = rgbToOklab(pixels[ri], pixels[ri + 1], pixels[ri + 2])
    oklab[oi] = lab.l
    oklab[oi + 1] = lab.a
    oklab[oi + 2] = lab.b
  }

  return oklab
}

/**
 * Bilinear downsample image to target maximum dimension
 *
 * @param pixels Source RGBA pixels
 * @param width Source width
 * @param height Source height
 * @param targetMax Maximum dimension (width or height)
 * @returns Downsampled OKLab array and new dimensions
 */
function downsampleToOklab(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  targetMax: number
): { data: Float32Array; width: number; height: number } {
  // Check if downsampling is needed
  const maxDim = Math.max(width, height)
  if (maxDim <= targetMax) {
    return {
      data: rgbaToOklabArray(pixels),
      width,
      height,
    }
  }

  // Calculate new dimensions maintaining aspect ratio
  const scale = targetMax / maxDim
  const newWidth = Math.round(width * scale)
  const newHeight = Math.round(height * scale)
  const pixelCount = newWidth * newHeight
  const oklab = new Float32Array(pixelCount * 3)

  // Bilinear interpolation
  for (let y = 0; y < newHeight; y++) {
    for (let x = 0; x < newWidth; x++) {
      // Map to source coordinates
      const srcX = (x + 0.5) * (width / newWidth) - 0.5
      const srcY = (y + 0.5) * (height / newHeight) - 0.5

      const x0 = Math.floor(srcX)
      const y0 = Math.floor(srcY)
      const x1 = Math.min(x0 + 1, width - 1)
      const y1 = Math.min(y0 + 1, height - 1)
      const fx = srcX - x0
      const fy = srcY - y0

      // Clamp to valid range
      const x0c = Math.max(0, x0)
      const y0c = Math.max(0, y0)

      // Sample 4 corners
      const i00 = (y0c * width + x0c) * 4
      const i10 = (y0c * width + x1) * 4
      const i01 = (y1 * width + x0c) * 4
      const i11 = (y1 * width + x1) * 4

      // Bilinear blend in RGB, then convert to OKLab
      const r =
        pixels[i00] * (1 - fx) * (1 - fy) +
        pixels[i10] * fx * (1 - fy) +
        pixels[i01] * (1 - fx) * fy +
        pixels[i11] * fx * fy
      const g =
        pixels[i00 + 1] * (1 - fx) * (1 - fy) +
        pixels[i10 + 1] * fx * (1 - fy) +
        pixels[i01 + 1] * (1 - fx) * fy +
        pixels[i11 + 1] * fx * fy
      const b =
        pixels[i00 + 2] * (1 - fx) * (1 - fy) +
        pixels[i10 + 2] * fx * (1 - fy) +
        pixels[i01 + 2] * (1 - fx) * fy +
        pixels[i11 + 2] * fx * fy

      const lab = rgbToOklab(Math.round(r), Math.round(g), Math.round(b))
      const oi = (y * newWidth + x) * 3
      oklab[oi] = lab.l
      oklab[oi + 1] = lab.a
      oklab[oi + 2] = lab.b
    }
  }

  return { data: oklab, width: newWidth, height: newHeight }
}

/**
 * Lanczos kernel (sinc-windowed sinc function)
 * L(x) = sinc(x) * sinc(x/a) for |x| < a, else 0
 * where sinc(x) = sin(πx)/(πx), sinc(0) = 1
 *
 * @param x Distance from center
 * @param a Lanczos parameter (3 for Lanczos-3)
 * @returns Kernel weight
 */
function lanczos(x: number, a: number): number {
  if (x === 0) return 1
  if (Math.abs(x) >= a) return 0
  const pix = Math.PI * x
  return (Math.sin(pix) / pix) * (Math.sin(pix / a) / (pix / a))
}

/**
 * Lanczos-3 upsample displacement field to original resolution
 * Uses sinc-windowed interpolation for reduced aliasing in dark regions
 *
 * @param displacements Displacement field [dL, da, db, ...]
 * @param srcWidth Source (small) width
 * @param srcHeight Source (small) height
 * @param dstWidth Destination (full) width
 * @param dstHeight Destination (full) height
 * @returns Upsampled displacement field
 */
function upsampleDisplacements(
  displacements: Float32Array,
  srcWidth: number,
  srcHeight: number,
  dstWidth: number,
  dstHeight: number
): Float32Array {
  if (srcWidth === dstWidth && srcHeight === dstHeight) {
    return displacements
  }

  const result = new Float32Array(dstWidth * dstHeight * 3)
  const a = 3 // Lanczos-3 parameter

  for (let y = 0; y < dstHeight; y++) {
    for (let x = 0; x < dstWidth; x++) {
      // Map to source coordinates
      const srcX = (x + 0.5) * (srcWidth / dstWidth) - 0.5
      const srcY = (y + 0.5) * (srcHeight / dstHeight) - 0.5

      const di = (y * dstWidth + x) * 3
      let sumL = 0,
        sumA = 0,
        sumB = 0,
        sumW = 0

      // Sample neighborhood with Lanczos-3 kernel (6x6 support)
      const x0 = Math.floor(srcX) - a + 1
      const y0 = Math.floor(srcY) - a + 1

      for (let ky = 0; ky < 2 * a; ky++) {
        const sy = y0 + ky
        if (sy < 0 || sy >= srcHeight) continue
        const wy = lanczos(srcY - sy, a)

        for (let kx = 0; kx < 2 * a; kx++) {
          const sx = x0 + kx
          if (sx < 0 || sx >= srcWidth) continue
          const wx = lanczos(srcX - sx, a)

          const w = wx * wy
          if (w === 0) continue

          const si = (sy * srcWidth + sx) * 3
          sumL += displacements[si] * w
          sumA += displacements[si + 1] * w
          sumB += displacements[si + 2] * w
          sumW += w
        }
      }

      // Normalize by total weight
      if (sumW > 0) {
        result[di] = sumL / sumW
        result[di + 1] = sumA / sumW
        result[di + 2] = sumB / sumW
      }
    }
  }

  return result
}

// ============================================================================
// CORE SLICED OPTIMAL TRANSPORT
// ============================================================================

/**
 * Indirect argsort: returns indices that would sort the array
 *
 * @param arr Array to sort
 * @returns Uint32Array of indices
 */
function argsort(arr: Float32Array): Uint32Array {
  const indices = new Uint32Array(arr.length)
  for (let i = 0; i < arr.length; i++) indices[i] = i
  indices.sort((a, b) => arr[a] - arr[b])
  return indices
}

/**
 * Compute 1D Optimal Transport mapping via rank matching
 *
 * 1D OT has a closed-form solution: sort both distributions and map
 * by rank (i-th smallest source → i-th smallest reference).
 *
 * For different-sized distributions, we use linear interpolation
 * to map fractional ranks.
 *
 * @param sourceProj 1D projections of source pixels
 * @param refProj 1D projections of reference pixels
 * @returns Mapped values for each source pixel (in original order)
 */
function solve1DOT(
  sourceProj: Float32Array,
  refProj: Float32Array
): Float32Array {
  const n = sourceProj.length
  const m = refProj.length

  // Sort both distributions
  const srcIndices = argsort(sourceProj)
  const refIndices = argsort(refProj)

  // Create sorted reference array for fast lookup
  const refSorted = new Float32Array(m)
  for (let i = 0; i < m; i++) {
    refSorted[i] = refProj[refIndices[i]]
  }

  // Map each source rank to corresponding reference rank
  const mapped = new Float32Array(n)

  for (let i = 0; i < n; i++) {
    // Fractional position in reference distribution
    const t = (i / (n - 1)) * (m - 1)
    const lo = Math.floor(t)
    const hi = Math.min(lo + 1, m - 1)
    const frac = t - lo

    // Linear interpolation for fractional rank
    const refValue = refSorted[lo] * (1 - frac) + refSorted[hi] * frac

    // Store at original source position
    mapped[srcIndices[i]] = refValue
  }

  return mapped
}

/**
 * Sliced Optimal Transport: approximate 3D OT via 1D projections
 *
 * For each random direction (slice):
 * 1. Project all source and reference points onto that direction
 * 2. Solve 1D OT via sorting (trivial closed-form solution)
 * 3. Accumulate displacement vector for each source pixel
 *
 * After all slices, average the displacements.
 * Applies adaptive clamping to low-L regions to prevent noise amplification.
 *
 * @param sourceOklab Source image in OKLab [L,a,b,...]
 * @param refOklab Reference image in OKLab [L,a,b,...]
 * @param sliceCount Number of random projection directions
 * @returns Displacement field [dL,da,db,...] to add to source
 */
function slicedOptimalTransport(
  sourceOklab: Float32Array,
  refOklab: Float32Array,
  sliceCount: number
): Float32Array {
  const srcPixels = sourceOklab.length / 3
  const refPixels = refOklab.length / 3

  // Accumulate displacements across all slices
  const displacements = new Float32Array(sourceOklab.length)

  // Pre-allocate projection arrays
  const srcProj = new Float32Array(srcPixels)
  const refProj = new Float32Array(refPixels)

  for (let slice = 0; slice < sliceCount; slice++) {
    // Random unit direction on sphere
    const [dx, dy, dz] = randomUnitVector()

    // Project source pixels onto this direction
    for (let i = 0; i < srcPixels; i++) {
      const oi = i * 3
      srcProj[i] =
        sourceOklab[oi] * dx + sourceOklab[oi + 1] * dy + sourceOklab[oi + 2] * dz
    }

    // Project reference pixels onto this direction
    for (let i = 0; i < refPixels; i++) {
      const oi = i * 3
      refProj[i] = refOklab[oi] * dx + refOklab[oi + 1] * dy + refOklab[oi + 2] * dz
    }

    // Solve 1D OT: get mapped projection values for source
    const mappedProj = solve1DOT(srcProj, refProj)

    // Accumulate displacement in the direction of projection
    // Displacement = (mapped - original) projected back onto 3D
    for (let i = 0; i < srcPixels; i++) {
      const delta = mappedProj[i] - srcProj[i]
      const oi = i * 3
      displacements[oi] += delta * dx
      displacements[oi + 1] += delta * dy
      displacements[oi + 2] += delta * dz
    }
  }

  // Average displacements across all slices
  const invSliceCount = 1 / sliceCount
  for (let i = 0; i < displacements.length; i++) {
    displacements[i] *= invSliceCount
  }

  // Adaptive displacement clamping for low-L regions
  // Reduces noise amplification in dark areas by scaling down displacements
  for (let i = 0; i < srcPixels; i++) {
    const oi = i * 3
    const L = sourceOklab[oi]

    // Check if projected result would be in low-L region
    const projectedL = L + displacements[oi]

    if (projectedL < LOW_L_THRESHOLD) {
      // Scale down displacement for dark regions to prevent amplification
      displacements[oi] *= LOW_L_DISPLACEMENT_FACTOR
      displacements[oi + 1] *= LOW_L_DISPLACEMENT_FACTOR
      displacements[oi + 2] *= LOW_L_DISPLACEMENT_FACTOR
    }
  }

  return displacements
}

// ============================================================================
// SHADOW NOISE REDUCTION
// ============================================================================

/**
 * Pre-compute 5x5 Gaussian spatial weights for bilateral filter
 * Kernel size 5x5 centered at (2,2), sigma_s = 2.0
 */
function computeBilateralSpatialWeights(): Float32Array {
  const weights = new Float32Array(25)
  const sigma2 = 2 * BILATERAL_SIGMA_S * BILATERAL_SIGMA_S
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const dist2 = dx * dx + dy * dy
      weights[(dy + 2) * 5 + (dx + 2)] = Math.exp(-dist2 / sigma2)
    }
  }
  return weights
}

/** Cached spatial weights for bilateral filter */
const BILATERAL_SPATIAL_WEIGHTS = computeBilateralSpatialWeights()

/**
 * Apply bilateral filter to shadow regions (L < threshold)
 * Reduces sensor noise in dark areas without blurring edges
 *
 * @param oklab OKLab array (modified in-place)
 * @param width Image width
 * @param height Image height
 */
function applyShadowBilateralFilter(
  oklab: Float32Array,
  width: number,
  height: number
): void {
  const pixelCount = width * height

  // Extract L channel for filtering
  const L = new Float32Array(pixelCount)
  for (let i = 0; i < pixelCount; i++) {
    L[i] = oklab[i * 3]
  }

  // Pre-compute range sigma factor
  const rangeFactor = -1 / (2 * BILATERAL_SIGMA_R * BILATERAL_SIGMA_R)

  // Output buffer for filtered L values
  const filteredL = new Float32Array(pixelCount)

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x
      const centerL = L[idx]

      // Only filter shadow pixels (L < 0.2)
      if (centerL >= SHADOW_DENOISE_THRESHOLD) {
        filteredL[idx] = centerL
        continue
      }

      let sumL = 0
      let sumW = 0

      // 5x5 bilateral kernel
      for (let dy = -2; dy <= 2; dy++) {
        const ny = y + dy
        if (ny < 0 || ny >= height) continue

        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx
          if (nx < 0 || nx >= width) continue

          const neighborL = L[ny * width + nx]

          // Spatial weight (pre-computed Gaussian)
          const spatialW = BILATERAL_SPATIAL_WEIGHTS[(dy + 2) * 5 + (dx + 2)]

          // Range weight (intensity similarity)
          const diff = neighborL - centerL
          const rangeW = Math.exp(diff * diff * rangeFactor)

          const w = spatialW * rangeW
          sumL += neighborL * w
          sumW += w
        }
      }

      filteredL[idx] = sumW > 0 ? sumL / sumW : centerL
    }
  }

  // Write filtered L back (only for shadow pixels)
  for (let i = 0; i < pixelCount; i++) {
    if (L[i] < SHADOW_DENOISE_THRESHOLD) {
      oklab[i * 3] = filteredL[i]
    }
  }
}

/**
 * Apply guided filter to L channel for shadow regions (L < threshold)
 * Smooths blocky patches while preserving edges using self-guidance
 *
 * Fast O(n) box filter implementation per Kaiming He et al.
 *
 * @param oklab OKLab array (modified in-place)
 * @param width Image width
 * @param height Image height
 */
function applyDarkGuidedFilter(
  oklab: Float32Array,
  width: number,
  height: number
): void {
  const pixelCount = width * height
  const r = GUIDED_FILTER_RADIUS
  const eps = GUIDED_FILTER_EPS

  // Extract L channel
  const I = new Float32Array(pixelCount)
  for (let i = 0; i < pixelCount; i++) {
    I[i] = oklab[i * 3]
  }

  // Helper: O(1) box filter using integral images (summed area table)
  const boxFilter = (src: Float32Array): Float32Array => {
    const out = new Float32Array(pixelCount)

    // Build integral image
    const integral = new Float32Array(pixelCount)
    for (let y = 0; y < height; y++) {
      let rowSum = 0
      for (let x = 0; x < width; x++) {
        rowSum += src[y * width + x]
        const above = y > 0 ? integral[(y - 1) * width + x] : 0
        integral[y * width + x] = rowSum + above
      }
    }

    // Compute box sums using integral image
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        // Clamp window to image bounds
        const y1 = Math.min(y + r, height - 1)
        const y0 = Math.max(y - r - 1, -1)
        const x1 = Math.min(x + r, width - 1)
        const x0 = Math.max(x - r - 1, -1)

        // Get corners from integral image
        const br = integral[y1 * width + x1]
        const bl = x0 >= 0 ? integral[y1 * width + x0] : 0
        const tr = y0 >= 0 ? integral[y0 * width + x1] : 0
        const tl = x0 >= 0 && y0 >= 0 ? integral[y0 * width + x0] : 0

        // Count actual pixels in window (for border handling)
        const wy = Math.min(y + r, height - 1) - Math.max(y - r, 0) + 1
        const wx = Math.min(x + r, width - 1) - Math.max(x - r, 0) + 1
        const count = wy * wx

        out[y * width + x] = (br - bl - tr + tl) / count
      }
    }

    return out
  }

  // Guided filter: q = a * I + b where a and b are computed locally
  // mean_I, mean_II (for variance), then a = cov / (var + eps), b = mean - a * mean_I

  // Since we're self-guiding (p = I), cov_Ip = var_I
  const meanI = boxFilter(I)

  // I^2 for variance computation
  const II = new Float32Array(pixelCount)
  for (let i = 0; i < pixelCount; i++) {
    II[i] = I[i] * I[i]
  }
  const meanII = boxFilter(II)

  // Compute a and b coefficients
  const a = new Float32Array(pixelCount)
  const b = new Float32Array(pixelCount)

  for (let i = 0; i < pixelCount; i++) {
    const varI = meanII[i] - meanI[i] * meanI[i]
    a[i] = varI / (varI + eps)
    b[i] = meanI[i] * (1 - a[i])
  }

  // Average a and b over window
  const meanA = boxFilter(a)
  const meanB = boxFilter(b)

  // Apply filter only to dark regions
  for (let i = 0; i < pixelCount; i++) {
    const originalL = I[i]
    if (originalL < DARK_SMOOTHING_THRESHOLD) {
      // Smoothed value
      const smoothedL = meanA[i] * originalL + meanB[i]
      // Blend based on how dark the pixel is (smoother blend for darker)
      const blend = 1 - originalL / DARK_SMOOTHING_THRESHOLD
      oklab[i * 3] = originalL * (1 - blend) + smoothedL * blend
    }
  }
}

// ============================================================================
// POST-PROCESSING
// ============================================================================

/**
 * Apply gentle shadow lift for dark images
 *
 * When the overall image is dark, shadows can get crushed.
 * This applies a subtle lift to the darkest regions that
 * tapers off toward mid-tones.
 *
 * @param oklab OKLab array (modified in-place)
 */
function applyShadowLift(oklab: Float32Array): void {
  const pixelCount = oklab.length / 3

  // Compute mean luminance
  let sumL = 0
  for (let i = 0; i < pixelCount; i++) {
    sumL += oklab[i * 3]
  }
  const meanL = sumL / pixelCount

  // Only apply to dark images
  if (meanL >= SHADOW_LIFT_THRESHOLD) {
    return
  }

  // Apply gradual lift to shadows
  const shadowThreshold = 0.2
  for (let i = 0; i < pixelCount; i++) {
    const oi = i * 3
    const L = oklab[oi]
    if (L < shadowThreshold) {
      // Lift that tapers off as L approaches shadowThreshold
      const liftAmount = SHADOW_LIFT_AMOUNT * (1 - L / shadowThreshold)
      oklab[oi] = L + liftAmount
    }
  }
}

/**
 * Apply 3×3 unsharp mask to L channel only
 *
 * Subtle edge enhancement that preserves color harmony.
 * Uses Gaussian blur then subtracts from original.
 *
 * @param oklab OKLab array (modified in-place)
 * @param width Image width
 * @param height Image height
 * @param strength Sharpening strength (0.1-0.2 is subtle)
 */
function applyUnsharpMask(
  oklab: Float32Array,
  width: number,
  height: number,
  strength: number
): void {
  if (strength <= 0) return

  const pixelCount = width * height

  // Extract L channel
  const L = new Float32Array(pixelCount)
  for (let i = 0; i < pixelCount; i++) {
    L[i] = oklab[i * 3]
  }

  // 3×3 Gaussian blur kernel (sum = 16)
  const blurred = new Float32Array(pixelCount)

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Clamp coordinates for edge pixels
      const x0 = Math.max(0, x - 1)
      const x1 = x
      const x2 = Math.min(width - 1, x + 1)
      const y0 = Math.max(0, y - 1)
      const y1 = y
      const y2 = Math.min(height - 1, y + 1)

      // Gaussian weights: [1,2,1; 2,4,2; 1,2,1] / 16
      const sum =
        L[y0 * width + x0] * 1 +
        L[y0 * width + x1] * 2 +
        L[y0 * width + x2] * 1 +
        L[y1 * width + x0] * 2 +
        L[y1 * width + x1] * 4 +
        L[y1 * width + x2] * 2 +
        L[y2 * width + x0] * 1 +
        L[y2 * width + x1] * 2 +
        L[y2 * width + x2] * 1

      blurred[y * width + x] = sum / 16
    }
  }

  // Apply unsharp mask: L_sharp = L + strength * (L - L_blur)
  for (let i = 0; i < pixelCount; i++) {
    const sharpened = L[i] + strength * (L[i] - blurred[i])
    // Clamp to valid range
    oklab[i * 3] = Math.max(0, Math.min(1, sharpened))
  }
}

// ============================================================================
// MAIN ENTRY POINT
// ============================================================================

/**
 * Apply Sliced Optimal Transport color transfer
 *
 * Full pipeline:
 * 1. Downsample source and reference to ~512×512 for fast SOT
 * 2. Pre-transfer: bilateral filter on shadow regions to reduce sensor noise
 * 3. Compute SOT displacements with adaptive clamping for dark regions
 * 4. Upsample displacement field with Lanczos-3 (reduces aliasing in darks)
 * 5. Apply displacements with intensity blending
 * 6. Post-transfer: guided filter smooths patches in dark areas
 * 7. Post-process: shadow lift + unsharp mask
 * 8. Convert back to RGB with soft gamut mapping
 *
 * @param sourcePixels Source image RGBA pixels
 * @param sourceWidth Source image width
 * @param sourceHeight Source image height
 * @param refPixels Reference image RGBA pixels
 * @param refWidth Reference image width
 * @param refHeight Reference image height
 * @param intensity Blend factor (0 = original, 1 = full transfer)
 * @param sliceCount Number of SOT slices (default 64)
 * @returns Processed RGBA pixels
 */
export function transferColor(
  sourcePixels: Uint8ClampedArray,
  sourceWidth: number,
  sourceHeight: number,
  refPixels: Uint8ClampedArray,
  refWidth: number,
  refHeight: number,
  intensity: number,
  sliceCount: number = DEFAULT_SLICE_COUNT
): Uint8ClampedArray {
  // Early exit for zero intensity
  if (intensity <= 0) {
    return new Uint8ClampedArray(sourcePixels)
  }

  // Step 1: Downsample both images for fast SOT computation
  const srcDown = downsampleToOklab(
    sourcePixels,
    sourceWidth,
    sourceHeight,
    DOWNSAMPLE_MAX
  )
  const refDown = downsampleToOklab(refPixels, refWidth, refHeight, DOWNSAMPLE_MAX)

  // Step 2: Pre-transfer shadow denoise on downsampled source
  // Bilateral filter reduces sensor noise in dark regions (L<0.2) without blurring edges
  applyShadowBilateralFilter(srcDown.data, srcDown.width, srcDown.height)

  // Step 3: Compute SOT displacements on downsampled images
  // Includes adaptive clamping to reduce amplification in low-L regions
  const displacementsSmall = slicedOptimalTransport(
    srcDown.data,
    refDown.data,
    sliceCount
  )

  // Step 4: Upsample displacement field with Lanczos-3 (less aliasing in darks)
  const displacements = upsampleDisplacements(
    displacementsSmall,
    srcDown.width,
    srcDown.height,
    sourceWidth,
    sourceHeight
  )

  // Step 5: Convert source to OKLab and apply displacements
  const pixelCount = sourceWidth * sourceHeight
  const resultOklab = new Float32Array(pixelCount * 3)

  for (let i = 0; i < pixelCount; i++) {
    const ri = i * 4
    const oi = i * 3

    // Skip transparent pixels
    if (sourcePixels[ri + 3] === 0) {
      const lab = rgbToOklab(sourcePixels[ri], sourcePixels[ri + 1], sourcePixels[ri + 2])
      resultOklab[oi] = lab.l
      resultOklab[oi + 1] = lab.a
      resultOklab[oi + 2] = lab.b
      continue
    }

    const lab = rgbToOklab(sourcePixels[ri], sourcePixels[ri + 1], sourcePixels[ri + 2])

    // Apply displacement with intensity blending
    resultOklab[oi] = lab.l + displacements[oi] * intensity
    resultOklab[oi + 1] = lab.a + displacements[oi + 1] * intensity
    resultOklab[oi + 2] = lab.b + displacements[oi + 2] * intensity
  }

  // Step 6: Post-transfer dark smoothing
  // Guided filter removes blocky patches in shadows (L<0.3) while preserving edges
  applyDarkGuidedFilter(resultOklab, sourceWidth, sourceHeight)

  // Step 7: Post-processing
  applyShadowLift(resultOklab)
  applyUnsharpMask(resultOklab, sourceWidth, sourceHeight, UNSHARP_STRENGTH)

  // Step 8: Convert back to RGB with soft gamut mapping
  const result = new Uint8ClampedArray(sourcePixels.length)

  for (let i = 0; i < pixelCount; i++) {
    const ri = i * 4
    const oi = i * 3

    const rgb = oklabToRgbSoft(resultOklab[oi], resultOklab[oi + 1], resultOklab[oi + 2])
    result[ri] = rgb.r
    result[ri + 1] = rgb.g
    result[ri + 2] = rgb.b
    result[ri + 3] = sourcePixels[ri + 3] // Preserve alpha
  }

  return result
}
