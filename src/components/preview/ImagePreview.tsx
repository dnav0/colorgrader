import { useState, useCallback } from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

interface ImagePreviewProps {
  originalSrc: string
  processedSrc?: string | null
  fileName?: string
  onClear: () => void
  className?: string
}

export function ImagePreview({ originalSrc, processedSrc, fileName, onClear, className }: ImagePreviewProps) {
  const [isLoaded, setIsLoaded] = useState(false)
  const [showOriginal, setShowOriginal] = useState(false)

  const hasColorGrade = !!processedSrc

  // Determine which image to display
  const displaySrc = showOriginal || !processedSrc ? originalSrc : processedSrc

  const handleToggleOriginal = useCallback(() => {
    setShowOriginal(prev => !prev)
  }, [])

  const handleImageLoad = useCallback(() => {
    setIsLoaded(true)
  }, [])

  // Truncate filename if too long
  const displayName = fileName && fileName.length > 30
    ? fileName.slice(0, 27) + "..."
    : fileName

  return (
    <div
      className={cn(
        // Mobile-first: full width on small screens, constrained on larger
        "relative w-full max-w-4xl rounded-xl shadow-sm overflow-hidden bg-secondary/30 group",
        // Mobile: no fixed aspect ratio - container adapts to image height
        // Desktop: fixed aspect ratio for consistent layout
        "sm:aspect-[4/3]",
        // Entrance animation
        "animate-scale-in",
        className
      )}
    >
      {/* Image - on mobile uses natural size, on desktop fills container */}
      <img
        src={displaySrc}
        alt={fileName || "Uploaded image"}
        onLoad={handleImageLoad}
        className={cn(
          // Mobile: width-constrained, natural height (no h-full)
          // Desktop: fills container with object-contain
          "w-full sm:h-full sm:object-contain",
          // Smooth fade-in transition
          "transition-opacity duration-300 ease-out",
          isLoaded ? "opacity-100" : "opacity-0"
        )}
      />

      {/* Loading placeholder - subtle pulse while image loads */}
      {!isLoaded && (
        <div className="absolute inset-0 flex items-center justify-center animate-pulse">
          <div className="w-12 h-12 rounded-full bg-muted-foreground/10" />
        </div>
      )}

      {/* Overlay bar at bottom - semi-transparent, mobile-friendly */}
      <div
        className={cn(
          "absolute bottom-0 left-0 right-0 px-3 sm:px-4 py-2 sm:py-3 bg-gradient-to-t from-black/50 to-transparent",
          "flex items-center justify-between gap-2 sm:gap-3",
          "transition-opacity duration-200",
          // On desktop: fade in on hover; on mobile: always visible
          "opacity-100 md:opacity-0 md:group-hover:opacity-100"
        )}
      >
        {/* File name - truncated, muted color, hidden on smallest screens */}
        <span className="text-xs sm:text-sm text-white/80 truncate flex-1 hidden xs:block sm:block">
          {displayName}
        </span>

        {/* Action buttons - touch-friendly sizing */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0 ml-auto">
          {/* Show Original button - only enabled when color grade is applied */}
          <Button
            variant="ghost"
            size="sm"
            disabled={!hasColorGrade}
            onClick={handleToggleOriginal}
            title={hasColorGrade ? (showOriginal ? "Show color graded" : "Show original") : "Apply a color grade first"}
            aria-pressed={showOriginal}
            className={cn(
              "text-white/70 hover:text-white hover:bg-white/10 disabled:opacity-50",
              // Minimum 44px touch target
              "min-h-[44px] min-w-[44px] px-2 sm:px-3",
              // Highlight when showing original
              showOriginal && hasColorGrade && "bg-white/20 text-white"
            )}
          >
            <span className="hidden sm:inline">{showOriginal ? "Show Graded" : "Show Original"}</span>
            <span className="sm:hidden">{showOriginal ? "Graded" : "Original"}</span>
          </Button>

          {/* Clear button - minimum 44px touch target */}
          <Button
            variant="ghost"
            size="sm"
            onClick={onClear}
            className={cn(
              "text-white/70 hover:text-white hover:bg-white/10",
              // Minimum 44px touch target
              "min-h-[44px] min-w-[44px] px-2 sm:px-3",
              "transition-transform duration-150 active:scale-95"
            )}
          >
            Clear
          </Button>
        </div>
      </div>
    </div>
  )
}
