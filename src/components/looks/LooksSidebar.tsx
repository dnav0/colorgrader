import { useState, useCallback, useEffect } from "react"
import { cn } from "@/lib/utils"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { LooksGrid } from "./LooksGrid"
import { CATEGORY_LABELS, REFERENCE_LOOKS, type LookCategory, type ReferenceLook } from "@/data/reference-looks"

const CATEGORIES: LookCategory[] = ["warm", "cool", "vibrant", "muted"]

// Size constraints
const MIN_WIDTH = 280
const MAX_WIDTH = 600
const DEFAULT_WIDTH = 384

interface LooksSidebarProps {
  onSelectLook: (look: ReferenceLook) => void
  selectedLookId?: string
  className?: string
}

/**
 * Desktop sidebar with tabbed category navigation
 * Shows a beautiful, always-visible looks browser
 * Resizable via drag handle on left edge
 */
export function LooksSidebar({
  onSelectLook,
  selectedLookId,
  className,
}: LooksSidebarProps) {
  const [width, setWidth] = useState(DEFAULT_WIDTH)
  const [isResizing, setIsResizing] = useState(false)

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    setIsResizing(true)
  }, [])

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isResizing) return

    // Calculate new width from right edge of viewport
    const newWidth = window.innerWidth - e.clientX

    // Clamp to min/max
    const clampedWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, newWidth))
    setWidth(clampedWidth)
  }, [isResizing])

  const handleMouseUp = useCallback(() => {
    setIsResizing(false)
  }, [])

  // Add/remove global mouse listeners when resizing
  useEffect(() => {
    if (isResizing) {
      document.addEventListener("mousemove", handleMouseMove)
      document.addEventListener("mouseup", handleMouseUp)
      // Prevent text selection while dragging
      document.body.style.userSelect = "none"
      document.body.style.cursor = "ew-resize"
    } else {
      document.removeEventListener("mousemove", handleMouseMove)
      document.removeEventListener("mouseup", handleMouseUp)
      document.body.style.userSelect = ""
      document.body.style.cursor = ""
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove)
      document.removeEventListener("mouseup", handleMouseUp)
      document.body.style.userSelect = ""
      document.body.style.cursor = ""
    }
  }, [isResizing, handleMouseMove, handleMouseUp])

  return (
    <aside
      style={{ width: `${width}px` }}
      className={cn(
        "h-full sticky top-0 flex flex-col relative",
        "bg-card/50 border-l border-border/50",
        "animate-fade-in",
        // Transition width when not actively resizing
        !isResizing && "transition-[width] duration-100",
        className
      )}
    >
      {/* Resize handle */}
      <div
        onMouseDown={handleMouseDown}
        className={cn(
          "absolute left-0 top-0 bottom-0 w-1 cursor-ew-resize z-20",
          "hover:bg-accent/50 active:bg-accent/70 transition-colors",
          isResizing && "bg-accent/70"
        )}
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize sidebar"
        aria-valuenow={width}
        aria-valuemin={MIN_WIDTH}
        aria-valuemax={MAX_WIDTH}
      >
        {/* Visual indicator on hover */}
        <div
          className={cn(
            "absolute left-0 top-1/2 -translate-y-1/2 w-1 h-12 rounded-full",
            "bg-muted-foreground/30 opacity-0 transition-opacity",
            "group-hover:opacity-100",
            isResizing && "opacity-100 bg-accent"
          )}
        />
      </div>

      {/* Header */}
      <header className="glass-header px-4 py-3 flex items-center justify-between flex-shrink-0">
        <h2 className="text-sm font-medium text-foreground">Looks</h2>
        <span className="text-xs text-muted-foreground">{REFERENCE_LOOKS.length} presets</span>
      </header>

      {/* Tabs + Content */}
      <div className="flex-1 sidebar-scroll p-4 overflow-y-auto">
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

          {CATEGORIES.map((cat) => (
            <TabsContent key={cat} value={cat}>
              <LooksGrid
                category={cat}
                onSelectLook={onSelectLook}
                selectedLookId={selectedLookId}
              />
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </aside>
  )
}
