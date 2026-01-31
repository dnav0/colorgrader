/**
 * Instagram crop presets for image export
 * All dimensions based on 2026 IG specifications
 */

/**
 * Crop preset definition
 */
export interface CropPreset {
  /** Unique identifier */
  id: string
  /** Display label */
  label: string
  /** Target width in pixels */
  width: number
  /** Target height in pixels */
  height: number
  /** Aspect ratio (width / height) */
  aspectRatio: number
}

/**
 * Instagram-ready crop presets
 * - square: 1:1 (1080x1080) - IG feed square
 * - portrait: 4:5 (1080x1350) - IG feed portrait
 * - tall: 3:4 (1080x1440) - IG new tall format (2026)
 * - story: 9:16 (1080x1920) - IG story/reel
 */
export const IG_PRESETS: readonly CropPreset[] = [
  {
    id: "square",
    label: "Square (1:1)",
    width: 1080,
    height: 1080,
    aspectRatio: 1,
  },
  {
    id: "portrait",
    label: "Portrait (4:5)",
    width: 1080,
    height: 1350,
    aspectRatio: 4 / 5,
  },
  {
    id: "tall",
    label: "Tall (3:4)",
    width: 1080,
    height: 1440,
    aspectRatio: 3 / 4,
  },
  {
    id: "story",
    label: "Story (9:16)",
    width: 1080,
    height: 1920,
    aspectRatio: 9 / 16,
  },
] as const
