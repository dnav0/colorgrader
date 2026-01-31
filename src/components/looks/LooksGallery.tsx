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
    <div className={cn("w-full", className)}>
      {/* Horizontal scrolling container */}
      <div
        className={cn(
          "flex gap-6 overflow-x-auto pb-4",
          "snap-x snap-mandatory",
          "scrollbar-thin",
          "[-webkit-overflow-scrolling:touch]"
        )}
      >
        {categoryOrder.map((category) => {
          const looks = looksByCategory.get(category)
          if (!looks || looks.length === 0) return null

          return (
            <div key={category} className="flex-shrink-0 snap-start">
              {/* Category heading */}
              <h3 className="text-xs font-medium text-muted-foreground mb-2 px-1">
                {CATEGORY_LABELS[category]}
              </h3>

              {/* Looks in this category */}
              <div className="flex gap-3">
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
      onClick={onSelect}
      className={cn(
        // Base styles
        "flex flex-col items-center gap-1.5",
        "group cursor-pointer",
        // Touch-friendly sizing (min 44px tap target)
        "min-w-[80px] sm:min-w-[100px]"
      )}
    >
      {/* Thumbnail container */}
      <div
        className={cn(
          // Size - responsive
          "w-20 h-20 sm:w-[100px] sm:h-[100px]",
          // Shape and overflow
          "rounded-lg overflow-hidden",
          // Border and ring for selection
          "ring-2 transition-all duration-200",
          isSelected
            ? "ring-accent ring-offset-2 ring-offset-background"
            : "ring-transparent",
          // Hover effects
          "group-hover:scale-105 group-hover:shadow-md"
        )}
      >
        <img
          src={look.thumbnail}
          alt={look.name}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      </div>

      {/* Look name */}
      <span
        className={cn(
          "text-xs text-center",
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
