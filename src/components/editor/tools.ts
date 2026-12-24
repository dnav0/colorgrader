import {
  Aperture,
  CloudFog,
  Contrast,
  Droplets,
  Grip,
  Lightbulb,
  Moon,
  Sun,
  SunDim,
  Thermometer,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import type { Adjustments } from "@/lib/color/adjust"

export interface Tool {
  id: keyof Adjustments
  label: string
  Icon: LucideIcon
  /** Lowest value; the highest is always 100 and the resting point 0 */
  min: -100 | 0
}

/** In the order people usually reach for them */
export const TOOLS: Tool[] = [
  { id: "light", label: "Light", Icon: Sun, min: -100 },
  { id: "contrast", label: "Contrast", Icon: Contrast, min: -100 },
  { id: "warmth", label: "Warmth", Icon: Thermometer, min: -100 },
  { id: "colour", label: "Colour", Icon: Droplets, min: -100 },
  { id: "shadows", label: "Shadows", Icon: Moon, min: -100 },
  { id: "highlights", label: "Highlights", Icon: SunDim, min: -100 },
  { id: "fade", label: "Fade", Icon: CloudFog, min: 0 },
  { id: "glow", label: "Glow", Icon: Lightbulb, min: -100 },
  { id: "vignette", label: "Vignette", Icon: Aperture, min: -100 },
  { id: "grain", label: "Grain", Icon: Grip, min: 0 },
]
