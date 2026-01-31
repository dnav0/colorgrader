import { cn } from "@/lib/utils"

interface IntensitySliderProps {
  /** Current intensity value (0-100) */
  value: number
  /** Callback when value changes */
  onChange: (value: number) => void
  /** Disabled state when no look is selected */
  disabled?: boolean
  /** Additional CSS classes */
  className?: string
}

/**
 * Intensity slider for controlling color transfer strength
 *
 * Features:
 * - Range 0-100 with live value display
 * - Custom styled track and thumb
 * - Smooth updates on drag (not just release)
 * - Disabled state for when no look is selected
 */
export function IntensitySlider({
  value,
  onChange,
  disabled = false,
  className,
}: IntensitySliderProps) {
  return (
    <div className={cn("w-full max-w-md", className)}>
      {/* Label and value display - responsive text */}
      <div className="flex items-center justify-between mb-2 sm:mb-3">
        <label
          htmlFor="intensity-slider"
          className={cn(
            "text-xs sm:text-sm font-medium",
            disabled ? "text-muted-foreground/50" : "text-foreground"
          )}
        >
          Intensity
        </label>
        <span
          className={cn(
            "text-xs sm:text-sm tabular-nums",
            disabled ? "text-muted-foreground/50" : "text-muted-foreground"
          )}
        >
          {value}%
        </span>
      </div>

      {/* Custom styled range input - larger touch target on mobile */}
      <input
        id="intensity-slider"
        type="range"
        min={0}
        max={100}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        disabled={disabled}
        aria-label="Color transfer intensity"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={`${value}%`}
        className={cn(
          // Base styles - increased height on mobile for easier touch
          "w-full h-3 sm:h-2 rounded-full appearance-none cursor-pointer",
          // Track styling
          "bg-stone-200",
          // Disabled state
          disabled && "opacity-50 cursor-not-allowed",
          // Custom slider thumb - larger on touch devices (minimum 44px effective area)
          "[&::-webkit-slider-thumb]:appearance-none",
          "[&::-webkit-slider-thumb]:w-7",
          "[&::-webkit-slider-thumb]:h-7",
          "[&::-webkit-slider-thumb]:sm:w-5",
          "[&::-webkit-slider-thumb]:sm:h-5",
          "[&::-webkit-slider-thumb]:rounded-full",
          "[&::-webkit-slider-thumb]:bg-primary",
          "[&::-webkit-slider-thumb]:shadow-md",
          "[&::-webkit-slider-thumb]:transition-transform",
          "[&::-webkit-slider-thumb]:duration-150",
          "[&::-webkit-slider-thumb]:hover:scale-110",
          "[&::-webkit-slider-thumb]:active:scale-95",
          // Firefox thumb - larger for touch
          "[&::-moz-range-thumb]:appearance-none",
          "[&::-moz-range-thumb]:w-7",
          "[&::-moz-range-thumb]:h-7",
          "[&::-moz-range-thumb]:rounded-full",
          "[&::-moz-range-thumb]:bg-primary",
          "[&::-moz-range-thumb]:border-0",
          "[&::-moz-range-thumb]:shadow-md",
          // Firefox track
          "[&::-moz-range-track]:bg-stone-200",
          "[&::-moz-range-track]:rounded-full",
          "[&::-moz-range-track]:h-3",
          "[&::-moz-range-track]:sm:h-2",
          // Focus ring
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        )}
      />
    </div>
  )
}
