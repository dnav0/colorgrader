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

const defaultStats: ColorStats = {
  meanL: 0.5,
  meanA: 0.0,
  meanB: 0.0,
  stdL: 0.2,
  stdA: 0.05,
  stdB: 0.05,
}

/**
 * Reference look definitions
 *
 * Note: referenceData is initially empty and will be populated
 * at runtime from the thumbnail images. For production, these
 * should be pre-computed 256×256 base64 images.
 */
export const REFERENCE_LOOKS: ReferenceLook[] = [
  // ============================================
  // WARM - Golden hour, sunset, autumn tones
  // ============================================
  {
    id: "warm-golden-fields",
    name: "Golden Fields",
    category: "warm",
    thumbnail: "/looks/warm-01.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.65, meanA: 0.02, meanB: 0.08 },
  },
  {
    id: "warm-amber-glow",
    name: "Amber Glow",
    category: "warm",
    thumbnail: "/looks/warm-02.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.6, meanA: 0.03, meanB: 0.09 },
  },
  {
    id: "warm-sunset-haze",
    name: "Sunset Haze",
    category: "warm",
    thumbnail: "/looks/warm-03.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.55, meanA: 0.04, meanB: 0.1 },
  },
  {
    id: "warm-sunrise",
    name: "Sunrise",
    category: "warm",
    thumbnail: "/looks/warm-04.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.58, meanA: 0.03, meanB: 0.07 },
  },
  {
    id: "warm-autumn-light",
    name: "Autumn Light",
    category: "warm",
    thumbnail: "/looks/warm-05.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.52, meanA: 0.02, meanB: 0.06 },
  },
  {
    id: "warm-golden-hour",
    name: "Golden Hour",
    category: "warm",
    thumbnail: "/looks/warm-06.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.62, meanA: 0.03, meanB: 0.08 },
  },
  {
    id: "warm-copper-tone",
    name: "Copper Tone",
    category: "warm",
    thumbnail: "/looks/warm-07.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.5, meanA: 0.04, meanB: 0.07 },
  },
  {
    id: "warm-city-glow",
    name: "City Glow",
    category: "warm",
    thumbnail: "/looks/warm-08.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.58, meanA: 0.02, meanB: 0.05 },
  },
  {
    id: "warm-beach-glow",
    name: "Beach Glow",
    category: "warm",
    thumbnail: "/looks/warm-09.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.6, meanA: 0.01, meanB: 0.06 },
  },
  {
    id: "warm-desert-sun",
    name: "Desert Sun",
    category: "warm",
    thumbnail: "/looks/warm-10.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.68, meanA: 0.02, meanB: 0.09 },
  },

  // ============================================
  // COOL - Blue hour, winter, ocean tones
  // ============================================
  {
    id: "cool-northern-lights",
    name: "Northern Lights",
    category: "cool",
    thumbnail: "/looks/cool-01.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.35, meanA: -0.02, meanB: -0.06 },
  },
  {
    id: "cool-snowy-peaks",
    name: "Snowy Peaks",
    category: "cool",
    thumbnail: "/looks/cool-02.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.45, meanA: -0.01, meanB: -0.05 },
  },
  {
    id: "cool-twilight",
    name: "Twilight",
    category: "cool",
    thumbnail: "/looks/cool-03.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.4, meanA: -0.02, meanB: -0.07 },
  },
  {
    id: "cool-ocean-deep",
    name: "Ocean Deep",
    category: "cool",
    thumbnail: "/looks/cool-04.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.5, meanA: -0.02, meanB: -0.08 },
  },
  {
    id: "cool-arctic-blue",
    name: "Arctic Blue",
    category: "cool",
    thumbnail: "/looks/cool-05.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.55, meanA: -0.01, meanB: -0.06 },
  },
  {
    id: "cool-winter-fog",
    name: "Winter Fog",
    category: "cool",
    thumbnail: "/looks/cool-06.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.6, meanA: -0.01, meanB: -0.04 },
  },
  {
    id: "cool-glacier",
    name: "Glacier",
    category: "cool",
    thumbnail: "/looks/cool-07.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.52, meanA: -0.02, meanB: -0.05 },
  },
  {
    id: "cool-mountain-blue",
    name: "Mountain Blue",
    category: "cool",
    thumbnail: "/looks/cool-08.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.48, meanA: -0.01, meanB: -0.06 },
  },
  {
    id: "cool-misty-valley",
    name: "Misty Valley",
    category: "cool",
    thumbnail: "/looks/cool-09.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.58, meanA: -0.01, meanB: -0.03 },
  },
  {
    id: "cool-alpine",
    name: "Alpine",
    category: "cool",
    thumbnail: "/looks/cool-10.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.5, meanA: -0.02, meanB: -0.04 },
  },

  // ============================================
  // VIBRANT - Saturated, colorful scenes
  // ============================================
  {
    id: "vibrant-starlit-harbor",
    name: "Starlit Harbor",
    category: "vibrant",
    thumbnail: "/looks/vibrant-01.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.45, meanA: 0.05, meanB: 0.06, stdA: 0.08, stdB: 0.08 },
  },
  {
    id: "vibrant-tropical-beach",
    name: "Tropical Beach",
    category: "vibrant",
    thumbnail: "/looks/vibrant-02.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.55, meanA: 0.04, meanB: 0.05, stdA: 0.07, stdB: 0.07 },
  },
  {
    id: "vibrant-neon-lake",
    name: "Neon Lake",
    category: "vibrant",
    thumbnail: "/looks/vibrant-03.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.5, meanA: 0.03, meanB: 0.04, stdA: 0.06, stdB: 0.06 },
  },
  {
    id: "vibrant-emerald-falls",
    name: "Emerald Falls",
    category: "vibrant",
    thumbnail: "/looks/vibrant-04.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.52, meanA: 0.05, meanB: 0.07, stdA: 0.08, stdB: 0.07 },
  },
  {
    id: "vibrant-neon-city",
    name: "Neon City",
    category: "vibrant",
    thumbnail: "/looks/vibrant-05.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.6, meanA: 0.03, meanB: 0.04, stdA: 0.06, stdB: 0.05 },
  },
  {
    id: "vibrant-starlit-peaks",
    name: "Starlit Peaks",
    category: "vibrant",
    thumbnail: "/looks/vibrant-06.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.55, meanA: 0.04, meanB: 0.06, stdA: 0.07, stdB: 0.07 },
  },
  {
    id: "vibrant-sunset-blaze",
    name: "Sunset Blaze",
    category: "vibrant",
    thumbnail: "/looks/vibrant-07.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.48, meanA: 0.02, meanB: -0.02, stdA: 0.08, stdB: 0.06 },
  },
  {
    id: "vibrant-cherry-blossom",
    name: "Cherry Blossom",
    category: "vibrant",
    thumbnail: "/looks/vibrant-08.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.55, meanA: 0.06, meanB: 0.03, stdA: 0.07, stdB: 0.06 },
  },
  {
    id: "vibrant-mountain-majesty",
    name: "Mountain Majesty",
    category: "vibrant",
    thumbnail: "/looks/vibrant-09.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.5, meanA: -0.02, meanB: 0.04, stdA: 0.06, stdB: 0.06 },
  },
  {
    id: "vibrant-sunset-coast",
    name: "Sunset Coast",
    category: "vibrant",
    thumbnail: "/looks/vibrant-10.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.5, meanA: 0.05, meanB: 0.06, stdA: 0.07, stdB: 0.07 },
  },

  // ============================================
  // MUTED - Desaturated, film-like tones
  // ============================================
  {
    id: "muted-cloud-cover",
    name: "Cloud Cover",
    category: "muted",
    thumbnail: "/looks/muted-01.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.6, stdA: 0.03, stdB: 0.03 },
  },
  {
    id: "muted-alpine-dawn",
    name: "Alpine Dawn",
    category: "muted",
    thumbnail: "/looks/muted-02.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.55, meanA: 0.01, meanB: 0.02, stdA: 0.03, stdB: 0.03 },
  },
  {
    id: "muted-soft-hills",
    name: "Soft Hills",
    category: "muted",
    thumbnail: "/looks/muted-03.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.62, stdA: 0.03, stdB: 0.03 },
  },
  {
    id: "muted-northern-glow",
    name: "Northern Glow",
    category: "muted",
    thumbnail: "/looks/muted-04.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.58, meanA: 0.02, meanB: 0.01, stdA: 0.04, stdB: 0.03 },
  },
  {
    id: "muted-autumn-fade",
    name: "Autumn Fade",
    category: "muted",
    thumbnail: "/looks/muted-05.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.5, meanA: -0.01, meanB: -0.01, stdA: 0.03, stdB: 0.04 },
  },
  {
    id: "muted-faded-peaks",
    name: "Faded Peaks",
    category: "muted",
    thumbnail: "/looks/muted-06.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.65, stdA: 0.02, stdB: 0.02 },
  },
  {
    id: "muted-morning-haze",
    name: "Morning Haze",
    category: "muted",
    thumbnail: "/looks/muted-07.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.48, meanA: -0.01, meanB: -0.02, stdA: 0.03, stdB: 0.03 },
  },
  {
    id: "muted-misty-woods",
    name: "Misty Woods",
    category: "muted",
    thumbnail: "/looks/muted-08.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.52, meanA: -0.01, meanB: 0.02, stdA: 0.04, stdB: 0.04 },
  },
  {
    id: "muted-foggy-shore",
    name: "Foggy Shore",
    category: "muted",
    thumbnail: "/looks/muted-09.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.55, meanA: 0.0, meanB: 0.01, stdA: 0.03, stdB: 0.03 },
  },
  {
    id: "muted-quiet-forest",
    name: "Quiet Forest",
    category: "muted",
    thumbnail: "/looks/muted-10.jpg",
    referenceData: "",
    stats: { ...defaultStats, meanL: 0.42, meanA: -0.01, meanB: -0.01, stdA: 0.04, stdB: 0.04 },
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
