import { useState, useCallback } from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

interface ImagePreviewProps {
  src: string
  fileName?: string
  onClear: () => void
  className?: string
}

export function ImagePreview({ src, fileName, onClear, className }: ImagePreviewProps) {
  const [isLoaded, setIsLoaded] = useState(false)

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
        "relative w-full max-w-4xl aspect-[4/3] rounded-xl shadow-sm overflow-hidden bg-secondary/30 group",
        className
      )}
    >
      {/* Image - fills container while maintaining aspect ratio */}
      <img
        src={src}
        alt={fileName || "Uploaded image"}
        onLoad={handleImageLoad}
        className={cn(
          "w-full h-full object-contain transition-opacity duration-300",
          isLoaded ? "opacity-100" : "opacity-0"
        )}
      />

      {/* Loading placeholder - subtle pulse while image loads */}
      {!isLoaded && (
        <div className="absolute inset-0 flex items-center justify-center animate-pulse">
          <div className="w-12 h-12 rounded-full bg-muted-foreground/10" />
        </div>
      )}

      {/* Overlay bar at bottom - semi-transparent, minimal */}
      <div
        className={cn(
          "absolute bottom-0 left-0 right-0 px-4 py-3 bg-gradient-to-t from-black/50 to-transparent",
          "flex items-center justify-between gap-3",
          "transition-opacity duration-200",
          // On desktop: fade in on hover; on mobile: always visible
          "opacity-100 md:opacity-0 md:group-hover:opacity-100"
        )}
      >
        {/* File name - truncated, muted color */}
        <span className="text-sm text-white/80 truncate flex-1">
          {displayName}
        </span>

        {/* Action buttons */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Show Original button - disabled for now */}
          <Button
            variant="ghost"
            size="sm"
            disabled
            title="Coming soon"
            className="text-white/70 hover:text-white hover:bg-white/10 disabled:opacity-50"
          >
            Show Original
          </Button>

          {/* Clear button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={onClear}
            className="text-white/70 hover:text-white hover:bg-white/10"
          >
            Clear
          </Button>
        </div>
      </div>
    </div>
  )
}
