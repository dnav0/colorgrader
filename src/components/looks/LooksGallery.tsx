import { cn } from "@/lib/utils"
import {
  CATEGORY_LABELS,
  getLooksByCategory,
  type ReferenceLook,
  type LookCategory,
} from "@/data/reference-looks"

interface LooksGalleryProps {
  /** Callback when user clicks a look */
  onSelectLook: (look: ReferenceLook) => void
  /** Currently selected look for visual highlight */
  selectedLookId?: string
  /** Additional CSS classes for layout flexibility */
  className?: string
}

/**
 * Horizontal scrolling gallery of reference looks grouped by category
 *
 * Features:
 * - Mobile-first horizontal scroll with snap points
 * - Category groupings with subtle headings
 * - Touch-friendly tap targets
 * - Selected state visual highlight
 */
export function LooksGallery({
  onSelectLook,
  selectedLookId,
  className,
}: LooksGalleryProps) {
  const looksByCategory = getLooksByCategory()

  // Order categories consistently
  const categoryOrder: LookCategory[] = ['warm', 'cool', 'vibrant', 'muted']

  return (
    <div className={cn("w-full relative animate-slide-up", className)}>
      {/* Fade edges to hint scrollability on mobile */}
      <div className="absolute left-0 top-0 bottom-4 w-4 bg-gradient-to-r from-background to-transparent pointer-events-none z-10 sm:hidden" />
      <div className="absolute right-0 top-0 bottom-4 w-4 bg-gradient-to-l from-background to-transparent pointer-events-none z-10 sm:hidden" />

      {/* Horizontal scrolling container */}
      <div
        role="listbox"
        aria-label="Color look presets"
        className={cn(
          "flex gap-4 sm:gap-6 overflow-x-auto pb-4 px-1",
          "snap-x snap-mandatory",
          "scrollbar-thin",
          "[-webkit-overflow-scrolling:touch]",
          // Smooth scroll behavior
          "scroll-smooth"
        )}
      >
        {categoryOrder.map((category) => {
          const looks = looksByCategory.get(category)
          if (!looks || looks.length === 0) return null

          return (
            <div key={category} className="flex-shrink-0 snap-start first:pl-0 last:pr-4">
              {/* Category heading - responsive text */}
              <h3 className="text-[10px] sm:text-xs font-medium text-muted-foreground mb-1.5 sm:mb-2 px-1">
                {CATEGORY_LABELS[category]}
              </h3>

              {/* Looks in this category */}
              <div className="flex gap-2 sm:gap-3">
                {looks.map((look) => (
                  <LookCard
                    key={look.id}
                    look={look}
                    isSelected={selectedLookId === look.id}
                    onSelect={() => onSelectLook(look)}
                  />
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

interface LookCardProps {
  look: ReferenceLook
  isSelected: boolean
  onSelect: () => void
}

/**
 * Individual look card with thumbnail and name
 */
function LookCard({ look, isSelected, onSelect }: LookCardProps) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={isSelected}
      aria-label={`${look.name} color look`}
      onClick={onSelect}
      className={cn(
        // Base styles
        "flex flex-col items-center gap-1 sm:gap-1.5",
        "group cursor-pointer",
        // Touch-friendly sizing - minimum 80px (exceeds 44px guideline)
        "min-w-[80px] sm:min-w-[100px]",
        // Active state feedback for touch
        "active:scale-95 transition-transform duration-100",
        // Focus visible styles for keyboard navigation
        "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-lg"
      )}
    >
      {/* Thumbnail container - touch-friendly minimum size */}
      <div
        className={cn(
          // Size - responsive, minimum 80px on mobile for easy tapping
          "w-[80px] h-[80px] sm:w-[100px] sm:h-[100px]",
          // Shape and overflow
          "rounded-lg overflow-hidden",
          // Border and ring for selection - smooth transitions
          "ring-2 transition-all duration-200 ease-out",
          isSelected
            ? "ring-accent ring-offset-2 ring-offset-background scale-[1.02] shadow-md"
            : "ring-transparent shadow-none",
          // Hover effects - subtle on desktop
          "sm:group-hover:scale-105 sm:group-hover:shadow-md"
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
      </div>

      {/* Look name - responsive text */}
      <span
        className={cn(
          "text-[10px] sm:text-xs text-center leading-tight",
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

// Re-export type for convenience
export type { ReferenceLook }
