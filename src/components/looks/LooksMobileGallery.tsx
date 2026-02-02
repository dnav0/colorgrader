import { cn } from "@/lib/utils"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { LookCard } from "./LookCard"
import {
  CATEGORY_LABELS,
  getLooksByCategory,
  type LookCategory,
  type ReferenceLook,
} from "@/data/reference-looks"

interface LooksMobileGalleryProps {
  onSelectLook: (look: ReferenceLook) => void
  selectedLookId?: string
  className?: string
}

const CATEGORIES: LookCategory[] = ["warm", "cool", "vibrant", "muted"]

/**
 * Mobile gallery with tabs for categories and larger look cards
 * Always visible at the bottom of the content flow
 */
export function LooksMobileGallery({
  onSelectLook,
  selectedLookId,
  className,
}: LooksMobileGalleryProps) {
  const looksByCategory = getLooksByCategory()

  return (
    <div className={cn("w-full animate-slide-up", className)}>
      {/* Section header */}
      <h3 className="text-sm font-medium text-foreground mb-3 px-1">Looks</h3>

      <Tabs defaultValue="warm" className="w-full">
        <TabsList animated className="w-full grid grid-cols-4 bg-muted/30 mb-4">
          {CATEGORIES.map((cat) => (
            <TabsTrigger
              key={cat}
              value={cat}
              className="text-xs px-2 data-[state=active]:text-accent z-10"
            >
              {CATEGORY_LABELS[cat]}
            </TabsTrigger>
          ))}
        </TabsList>

        {CATEGORIES.map((cat) => {
          const looks = looksByCategory.get(cat) || []
          return (
            <TabsContent key={cat} value={cat}>
              <div
                role="listbox"
                aria-label={`${CATEGORY_LABELS[cat]} color looks`}
                className="grid grid-cols-2 gap-4"
              >
                {looks.map((look, index) => (
                  <div
                    key={look.id}
                    className="animate-tab-slide"
                    style={{ animationDelay: `${index * 50}ms` }}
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
            </TabsContent>
          )
        })}
      </Tabs>
    </div>
  )
}
