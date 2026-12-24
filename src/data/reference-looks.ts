/**
 * Reference looks: photos whose grade can be applied to the user's own photo.
 * The grade is measured from the image at runtime, see src/lib/color.
 */

import type { LookDesign } from "@/lib/color/design"
import { CINEMATIC_LOOKS } from "./cinematic-looks"

export type LookCategory = "cinematic" | "warm" | "cool" | "vibrant" | "muted"

/** Categories in display order; the first is shown by default */
export const CATEGORIES: LookCategory[] = ["cinematic", "warm", "cool", "vibrant", "muted"]

export interface ReferenceLook {
  /** Unique identifier */
  id: string
  /** Display name */
  name: string
  /** Category for grouping */
  category: LookCategory
  /** Path to thumbnail image; measured for the grade unless `design` is set */
  thumbnail: string
  /** Hand-designed grade, used instead of measuring the thumbnail */
  design?: LookDesign
  /** Strength to start at (0-100), until the user moves the slider */
  defaultIntensity?: number
}

/** Reference look definitions */
export const REFERENCE_LOOKS: ReferenceLook[] = [
  ...CINEMATIC_LOOKS,
  // ============================================
  // WARM - Golden hour, sunset, autumn tones
  // ============================================
  {
    id: "warm-golden-fields",
    name: "Golden Fields",
    category: "warm",
    thumbnail: "/looks/warm-01.jpg",
  },
  {
    id: "warm-amber-glow",
    name: "Amber Glow",
    category: "warm",
    thumbnail: "/looks/warm-02.jpg",
  },
  {
    id: "warm-sunset-haze",
    name: "Sunset Haze",
    category: "warm",
    thumbnail: "/looks/warm-03.jpg",
  },
  {
    id: "warm-sunrise",
    name: "Sunrise",
    category: "warm",
    thumbnail: "/looks/warm-04.jpg",
  },
  {
    id: "warm-autumn-light",
    name: "Autumn Light",
    category: "warm",
    thumbnail: "/looks/warm-05.jpg",
  },
  {
    id: "warm-golden-hour",
    name: "Golden Hour",
    category: "warm",
    thumbnail: "/looks/warm-06.jpg",
  },
  {
    id: "warm-copper-tone",
    name: "Copper Tone",
    category: "warm",
    thumbnail: "/looks/warm-07.jpg",
  },
  {
    id: "warm-city-glow",
    name: "City Glow",
    category: "warm",
    thumbnail: "/looks/warm-08.jpg",
  },
  {
    id: "warm-beach-glow",
    name: "Beach Glow",
    category: "warm",
    thumbnail: "/looks/warm-09.jpg",
  },
  {
    id: "warm-desert-sun",
    name: "Desert Sun",
    category: "warm",
    thumbnail: "/looks/warm-10.jpg",
  },

  // ============================================
  // COOL - Blue hour, winter, ocean tones
  // ============================================
  {
    id: "cool-northern-lights",
    name: "Northern Lights",
    category: "cool",
    thumbnail: "/looks/cool-01.jpg",
  },
  {
    id: "cool-snowy-peaks",
    name: "Snowy Peaks",
    category: "cool",
    thumbnail: "/looks/cool-02.jpg",
  },
  {
    id: "cool-twilight",
    name: "Twilight",
    category: "cool",
    thumbnail: "/looks/cool-03.jpg",
  },
  {
    id: "cool-ocean-deep",
    name: "Ocean Deep",
    category: "cool",
    thumbnail: "/looks/cool-04.jpg",
  },
  {
    id: "cool-arctic-blue",
    name: "Arctic Blue",
    category: "cool",
    thumbnail: "/looks/cool-05.jpg",
  },
  {
    id: "cool-winter-fog",
    name: "Winter Fog",
    category: "cool",
    thumbnail: "/looks/cool-06.jpg",
  },
  {
    id: "cool-glacier",
    name: "Glacier",
    category: "cool",
    thumbnail: "/looks/cool-07.jpg",
  },
  {
    id: "cool-mountain-blue",
    name: "Mountain Blue",
    category: "cool",
    thumbnail: "/looks/cool-08.jpg",
  },
  {
    id: "cool-misty-valley",
    name: "Misty Valley",
    category: "cool",
    thumbnail: "/looks/cool-09.jpg",
  },
  {
    id: "cool-alpine",
    name: "Alpine",
    category: "cool",
    thumbnail: "/looks/cool-10.jpg",
  },

  // ============================================
  // VIBRANT - Saturated, colorful scenes
  // ============================================
  {
    id: "vibrant-starlit-harbor",
    name: "Starlit Harbor",
    category: "vibrant",
    thumbnail: "/looks/vibrant-01.jpg",
  },
  {
    id: "vibrant-tropical-beach",
    name: "Tropical Beach",
    category: "vibrant",
    thumbnail: "/looks/vibrant-02.jpg",
  },
  {
    id: "vibrant-neon-lake",
    name: "Neon Lake",
    category: "vibrant",
    thumbnail: "/looks/vibrant-03.jpg",
  },
  {
    id: "vibrant-emerald-falls",
    name: "Emerald Falls",
    category: "vibrant",
    thumbnail: "/looks/vibrant-04.jpg",
  },
  {
    id: "vibrant-neon-city",
    name: "Neon City",
    category: "vibrant",
    thumbnail: "/looks/vibrant-05.jpg",
  },
  {
    id: "vibrant-starlit-peaks",
    name: "Starlit Peaks",
    category: "vibrant",
    thumbnail: "/looks/vibrant-06.jpg",
  },
  {
    id: "vibrant-sunset-blaze",
    name: "Sunset Blaze",
    category: "vibrant",
    thumbnail: "/looks/vibrant-07.jpg",
  },
  {
    id: "vibrant-cherry-blossom",
    name: "Cherry Blossom",
    category: "vibrant",
    thumbnail: "/looks/vibrant-08.jpg",
  },
  {
    id: "vibrant-mountain-majesty",
    name: "Mountain Majesty",
    category: "vibrant",
    thumbnail: "/looks/vibrant-09.jpg",
  },
  {
    id: "vibrant-sunset-coast",
    name: "Sunset Coast",
    category: "vibrant",
    thumbnail: "/looks/vibrant-10.jpg",
  },

  // ============================================
  // MUTED - Desaturated, film-like tones
  // ============================================
  {
    id: "muted-cloud-cover",
    name: "Cloud Cover",
    category: "muted",
    thumbnail: "/looks/muted-01.jpg",
  },
  {
    id: "muted-alpine-dawn",
    name: "Alpine Dawn",
    category: "muted",
    thumbnail: "/looks/muted-02.jpg",
  },
  {
    id: "muted-soft-hills",
    name: "Soft Hills",
    category: "muted",
    thumbnail: "/looks/muted-03.jpg",
  },
  {
    id: "muted-northern-glow",
    name: "Northern Glow",
    category: "muted",
    thumbnail: "/looks/muted-04.jpg",
  },
  {
    id: "muted-autumn-fade",
    name: "Autumn Fade",
    category: "muted",
    thumbnail: "/looks/muted-05.jpg",
  },
  {
    id: "muted-faded-peaks",
    name: "Faded Peaks",
    category: "muted",
    thumbnail: "/looks/muted-06.jpg",
  },
  {
    id: "muted-morning-haze",
    name: "Morning Haze",
    category: "muted",
    thumbnail: "/looks/muted-07.jpg",
  },
  {
    id: "muted-misty-woods",
    name: "Misty Woods",
    category: "muted",
    thumbnail: "/looks/muted-08.jpg",
  },
  {
    id: "muted-foggy-shore",
    name: "Foggy Shore",
    category: "muted",
    thumbnail: "/looks/muted-09.jpg",
  },
  {
    id: "muted-quiet-forest",
    name: "Quiet Forest",
    category: "muted",
    thumbnail: "/looks/muted-10.jpg",
  },
]

/**
 * Category display labels and order
 */
export const CATEGORY_LABELS: Record<LookCategory, string> = {
  cinematic: "Cinematic",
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

/** Load a look's reference photo as pixels */
export async function loadReferenceImageData(look: ReferenceLook): Promise<ImageData> {
  const img = new Image()
  img.src = look.thumbnail
  try {
    await img.decode()
  } catch {
    throw new Error(`Failed to load reference image: ${look.thumbnail}`)
  }
  const canvas = document.createElement("canvas")
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Could not get canvas context")
  ctx.drawImage(img, 0, 0)
  return ctx.getImageData(0, 0, canvas.width, canvas.height)
}
