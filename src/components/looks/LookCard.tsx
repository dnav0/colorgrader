import { cn } from "@/lib/utils"
import type { ReferenceLook } from "@/data/reference-looks"

interface LookCardProps {
  look: ReferenceLook
  isSelected: boolean
  onSelect: () => void
  /** Display variant: gallery = small horizontal, grid = larger vertical */
  variant?: "gallery" | "grid"
}

/**
 * Individual look card with thumbnail and name
 * Used in both sidebar grid and mobile horizontal gallery
 */
export function LookCard({
  look,
  isSelected,
  onSelect,
  variant = "gallery",
}: LookCardProps) {
  const isGrid = variant === "grid"

  return (
    <button
      type="button"
      role="option"
      aria-selected={isSelected}
      aria-label={`${look.name} color look`}
      onClick={onSelect}
      className={cn(
        // Base styles
        "relative group cursor-pointer",
        "flex flex-col items-center",
        isGrid ? "gap-2" : "gap-1 sm:gap-1.5",
        // Size variants
        isGrid
          ? "w-full"
          : "min-w-[80px] sm:min-w-[100px] flex-shrink-0",
        // Active state feedback for touch
        "active:scale-95 transition-transform duration-100",
        // Focus visible styles for keyboard navigation
        "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-lg"
      )}
    >
      {/* Thumbnail container */}
      <div
        className={cn(
          // Size - responsive
          isGrid
            ? "w-full aspect-square"
            : "w-[80px] h-[80px] sm:w-[100px] sm:h-[100px]",
          // Shape and overflow
          "rounded-lg overflow-hidden",
          // Border and ring for selection - smooth transitions
          "ring-2 transition-all duration-200 ease-out",
          isSelected
            ? "ring-accent ring-offset-2 ring-offset-background scale-[1.02] shadow-lg"
            : "ring-transparent shadow-sm",
          // Hover effects
          "group-hover:ring-accent/50 group-hover:shadow-md group-hover:scale-[1.02]"
        )}
      >
        <img
          src={look.thumbnail}
          alt={look.name}
          className={cn(
            "w-full h-full object-cover",
            // Smooth image transitions
            "transition-transform duration-200 ease-out"
          )}
          loading="lazy"
        />

        {/* Selection overlay */}
        {isSelected && (
          <div className="absolute inset-0 bg-accent/10 rounded-lg pointer-events-none" />
        )}
      </div>

      {/* Look name */}
      <span
        className={cn(
          "text-center leading-tight",
          isGrid ? "text-xs" : "text-[10px] sm:text-xs",
          "transition-colors duration-200",
          isSelected ? "text-foreground font-medium" : "text-muted-foreground",
          "group-hover:text-foreground"
        )}
      >
        {look.name}
      </span>
    </button>
  )
}
