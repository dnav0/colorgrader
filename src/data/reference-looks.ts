/**
 * Reference looks data with embedded reference images for SOT color transfer
 *
 * Each look contains:
 * - Display metadata (name, category, thumbnail)
 * - Embedded 256×256 reference image as base64 data URL
 * - Legacy color statistics (deprecated, kept for compatibility)
 *
 * The referenceData field contains the actual image data used by
 * Sliced Optimal Transport for color matching.
 */

/**
 * @deprecated SOT color transfer uses referenceData instead.
 * Kept for backward compatibility with existing looks data format.
 */
export interface ColorStats {
  /** Mean lightness (0-1 in OKLab) */
  meanL: number
  /** Mean a channel (green-red axis, typically -0.4 to 0.4) */
  meanA: number
  /** Mean b channel (blue-yellow axis, typically -0.4 to 0.4) */
  meanB: number
  /** Standard deviation of lightness */
  stdL: number
  /** Standard deviation of a channel */
  stdA: number
  /** Standard deviation of b channel */
  stdB: number
}

export type LookCategory = "warm" | "cool" | "vibrant" | "muted"

export interface ReferenceLook {
  /** Unique identifier */
  id: string
  /** Display name */
  name: string
  /** Category for grouping */
  category: LookCategory
  /** Path to thumbnail image (for gallery display) */
  thumbnail: string
  /**
   * Base64 data URL of reference image (256×256 PNG)
   * Used by SOT algorithm for color distribution matching
   */
  referenceData: string
  /**
   * @deprecated Pre-computed color statistics (unused by SOT)
   * Kept for backward compatibility
   */
  stats: ColorStats
}

/**
 * Reference look definitions
 *
 * Note: referenceData is initially empty and will be populated
 * at runtime from the thumbnail images. For production, these
 * should be pre-computed 256×256 base64 images.
 */
export const REFERENCE_LOOKS: ReferenceLook[] = [
  // Warm category - golden hour, sunset tones
  {
    id: "golden-hour",
    name: "Golden Hour",
    category: "warm",
    thumbnail: "/looks/golden-hour.jpg",
    referenceData: "", // Will be loaded from thumbnail
    stats: {
      meanL: 0.65,
      meanA: 0.02,
      meanB: 0.08,
      stdL: 0.2,
      stdA: 0.05,
      stdB: 0.06,
    },
  },
  {
    id: "sunset-lift",
    name: "Sunset Lift",
    category: "warm",
    thumbnail: "/looks/sunset-lift.jpg",
    referenceData: "",
    stats: {
      meanL: 0.55,
      meanA: 0.04,
      meanB: 0.1,
      stdL: 0.22,
      stdA: 0.06,
      stdB: 0.07,
    },
  },

  // Cool category - moody, blue-tinted
  {
    id: "cool-steel",
    name: "Cool Steel",
    category: "cool",
    thumbnail: "/looks/cool-steel.jpg",
    referenceData: "",
    stats: {
      meanL: 0.5,
      meanA: -0.02,
      meanB: -0.05,
      stdL: 0.25,
      stdA: 0.04,
      stdB: 0.05,
    },
  },
  {
    id: "morning-mist",
    name: "Morning Mist",
    category: "cool",
    thumbnail: "/looks/morning-mist.jpg",
    referenceData: "",
    stats: {
      meanL: 0.6,
      meanA: -0.01,
      meanB: -0.03,
      stdL: 0.18,
      stdA: 0.03,
      stdB: 0.04,
    },
  },

  // Vibrant category - punchy, saturated
  {
    id: "punch",
    name: "Punch",
    category: "vibrant",
    thumbnail: "/looks/punch.jpg",
    referenceData: "",
    stats: {
      meanL: 0.55,
      meanA: 0.03,
      meanB: 0.05,
      stdL: 0.24,
      stdA: 0.07,
      stdB: 0.07,
    },
  },
  {
    id: "neon-city",
    name: "Neon City",
    category: "vibrant",
    thumbnail: "/looks/neon-city.jpg",
    referenceData: "",
    stats: {
      meanL: 0.58,
      meanA: 0.05,
      meanB: 0.06,
      stdL: 0.22,
      stdA: 0.08,
      stdB: 0.06,
    },
  },

  // Muted category - desaturated, film-like
  {
    id: "vintage-film",
    name: "Vintage Film",
    category: "muted",
    thumbnail: "/looks/vintage-film.jpg",
    referenceData: "",
    stats: {
      meanL: 0.58,
      meanA: 0.01,
      meanB: 0.02,
      stdL: 0.18,
      stdA: 0.03,
      stdB: 0.03,
    },
  },
  {
    id: "soft-fade",
    name: "Soft Fade",
    category: "muted",
    thumbnail: "/looks/soft-fade.jpg",
    referenceData: "",
    stats: {
      meanL: 0.62,
      meanA: 0.0,
      meanB: 0.01,
      stdL: 0.15,
      stdA: 0.03,
      stdB: 0.03,
    },
  },
]

/**
 * Category display labels and order
 */
export const CATEGORY_LABELS: Record<LookCategory, string> = {
  warm: "Warm",
  cool: "Cool",
  vibrant: "Vibrant",
  muted: "Muted",
}

/**
 * Get looks grouped by category
 */
export function getLooksByCategory(): Map<LookCategory, ReferenceLook[]> {
  const grouped = new Map<LookCategory, ReferenceLook[]>()

  for (const look of REFERENCE_LOOKS) {
    const existing = grouped.get(look.category) || []
    grouped.set(look.category, [...existing, look])
  }

  return grouped
}

/**
 * Load reference image data from thumbnail URL
 * Resizes to 256×256 for efficient SOT processing
 *
 * @param look Reference look to load
 * @returns Promise resolving to ImageData of reference image
 */
export async function loadReferenceImageData(
  look: ReferenceLook
): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = "anonymous"

    img.onload = () => {
      // Resize to 256×256 for SOT (smaller = faster)
      const size = 256
      const canvas = document.createElement("canvas")
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext("2d")

      if (!ctx) {
        reject(new Error("Could not get canvas context"))
        return
      }

      // Draw centered/cropped to fill square
      const srcSize = Math.min(img.naturalWidth, img.naturalHeight)
      const srcX = (img.naturalWidth - srcSize) / 2
      const srcY = (img.naturalHeight - srcSize) / 2

      ctx.drawImage(img, srcX, srcY, srcSize, srcSize, 0, 0, size, size)
      resolve(ctx.getImageData(0, 0, size, size))
    }

    img.onerror = () => {
      reject(new Error(`Failed to load reference image: ${look.thumbnail}`))
    }

    img.src = look.thumbnail
  })
}
