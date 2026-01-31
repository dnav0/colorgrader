/**
 * Reference looks data with pre-computed OKLab color statistics
 *
 * These statistics represent the color characteristics of each look
 * and will be used by the color matching engine to transfer the look
 * to user photos.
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

export type LookCategory = 'warm' | 'cool' | 'vibrant' | 'muted'

export interface ReferenceLook {
  /** Unique identifier */
  id: string
  /** Display name */
  name: string
  /** Category for grouping */
  category: LookCategory
  /** Path to thumbnail image */
  thumbnail: string
  /** Pre-computed color statistics */
  stats: ColorStats
}

/**
 * Curated reference looks from professional photography
 *
 * Each look has pre-computed OKLab statistics that define its
 * color characteristics. Images sourced from Unsplash spanning
 * architecture, landscape, portrait, and street photography.
 */
export const REFERENCE_LOOKS: ReferenceLook[] = [
  // Warm category - golden hour, sunset tones
  {
    id: 'golden-hour',
    name: 'Golden Hour',
    category: 'warm',
    thumbnail: '/looks/golden-hour.jpg',
    stats: {
      meanL: 0.65,
      meanA: 0.02,
      meanB: 0.08,
      stdL: 0.20,
      stdA: 0.05,
      stdB: 0.06,
    },
  },
  {
    id: 'sunset-lift',
    name: 'Sunset Lift',
    category: 'warm',
    thumbnail: '/looks/sunset-lift.jpg',
    stats: {
      meanL: 0.55,
      meanA: 0.04,
      meanB: 0.10,
      stdL: 0.22,
      stdA: 0.06,
      stdB: 0.07,
    },
  },

  // Cool category - moody, blue-tinted
  {
    id: 'cool-steel',
    name: 'Cool Steel',
    category: 'cool',
    thumbnail: '/looks/cool-steel.jpg',
    stats: {
      meanL: 0.50,
      meanA: -0.02,
      meanB: -0.05,
      stdL: 0.25,
      stdA: 0.04,
      stdB: 0.05,
    },
  },
  {
    id: 'morning-mist',
    name: 'Morning Mist',
    category: 'cool',
    thumbnail: '/looks/morning-mist.jpg',
    stats: {
      meanL: 0.60,
      meanA: -0.01,
      meanB: -0.03,
      stdL: 0.18,
      stdA: 0.03,
      stdB: 0.04,
    },
  },

  // Vibrant category - punchy, saturated
  {
    id: 'punch',
    name: 'Punch',
    category: 'vibrant',
    thumbnail: '/looks/punch.jpg',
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
    id: 'neon-city',
    name: 'Neon City',
    category: 'vibrant',
    thumbnail: '/looks/neon-city.jpg',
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
    id: 'vintage-film',
    name: 'Vintage Film',
    category: 'muted',
    thumbnail: '/looks/vintage-film.jpg',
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
    id: 'soft-fade',
    name: 'Soft Fade',
    category: 'muted',
    thumbnail: '/looks/soft-fade.jpg',
    stats: {
      meanL: 0.62,
      meanA: 0.00,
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
  warm: 'Warm',
  cool: 'Cool',
  vibrant: 'Vibrant',
  muted: 'Muted',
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
