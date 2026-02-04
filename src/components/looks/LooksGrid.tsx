import { cn } from "@/lib/utils"
import { LookCard } from "./LookCard"
import { getLooksByCategory, type LookCategory, type ReferenceLook } from "@/data/reference-looks"

interface LooksGridProps {
  category: LookCategory
  onSelectLook: (look: ReferenceLook) => void
  selectedLookId?: string
  className?: string
}

/**
 * Vertical 2-column grid of looks for a specific category
 * Used in the desktop sidebar tabs
 */
export function LooksGrid({
  category,
  onSelectLook,
  selectedLookId,
  className,
}: LooksGridProps) {
  const looks = getLooksByCategory().get(category) || []

  return (
    <div
      role="listbox"
      aria-label={`${category} color looks`}
      className={cn("grid grid-cols-2 gap-3", className)}
    >
      {looks.map((look, index) => (
        <div
          key={look.id}
          className="animate-scale-fade-in"
          style={{ animationDelay: `${index * 30}ms` }}
        >
          <LookCard
            look={look}
            isSelected={selectedLookId === look.id}
            onSelect={() => onSelectLook(look)}
            variant="grid"
          />
        </div>
      ))}
    </div>
  )
}
