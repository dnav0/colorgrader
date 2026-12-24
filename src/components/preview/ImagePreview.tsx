import { useState, useCallback, useLayoutEffect, useRef } from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ProcessingIndicator } from "@/components/ui/ProcessingIndicator"

interface ImagePreviewProps {
  originalSrc: string
  /** The photo graded at full strength, blended over the original */
  gradedCanvas?: HTMLCanvasElement | null
  /** Strength of the grade (0-100) */
  intensity?: number
  fileName?: string
  className?: string
  isProcessing?: boolean
  processingKey?: string
}

/** Shows a canvas in the React tree, stretched over the image below it */
function CanvasLayer({ source, opacity }: { source: HTMLCanvasElement; opacity: number }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useLayoutEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    canvas.width = source.width
    canvas.height = source.height
    canvas.getContext("2d")?.drawImage(source, 0, 0)
  }, [source])

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full"
      style={{ opacity }}
    />
  )
}

export function ImagePreview({
  originalSrc,
  gradedCanvas,
  intensity = 100,
  fileName,
  className,
  isProcessing = false,
  processingKey,
}: ImagePreviewProps) {
  const [isLoaded, setIsLoaded] = useState(false)
  const [showOriginal, setShowOriginal] = useState(false)

  const hasColorGrade = !!gradedCanvas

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
    <div className={cn("relative", className)}>
      {/* Image container */}
      <div
        className={cn(
          // Mobile-first: full width on small screens
          "relative w-full rounded-xl shadow-sm overflow-hidden bg-black/40 group",
          // Desktop: shrink to fit image width, centered
          "sm:w-fit sm:max-w-4xl sm:mx-auto",
          // Entrance animation
          "animate-scale-in"
        )}
      >
        {/* Top-right: Show Original toggle - only when color grade is applied */}
        {hasColorGrade && (
          <div className="absolute top-3 right-3 z-10">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleToggleOriginal}
              title={showOriginal ? "Show color graded" : "Show original"}
              aria-pressed={showOriginal}
              className={cn(
                "shadow-lg",
                showOriginal
                  ? "bg-accent text-accent-foreground hover:bg-accent/90"
                  : "bg-white/90 hover:bg-white text-gray-900"
              )}
            >
              {showOriginal ? "Show Graded" : "Show Original"}
            </Button>
          </div>
        )}

        {/* Image - constrained to max height on desktop */}
        <img
          src={originalSrc}
          alt={fileName || "Uploaded image"}
          onLoad={handleImageLoad}
          className={cn(
            // Mobile: width-constrained, natural height
            // Desktop: constrain max height, width adapts to aspect ratio
            "w-full sm:w-auto sm:max-h-[70vh] sm:max-w-full",
            // Smooth fade-in transition
            "transition-opacity duration-300 ease-out",
            isLoaded ? "opacity-100" : "opacity-0"
          )}
        />

        {/* Graded layer: its opacity is the intensity, so the slider is instant */}
        {gradedCanvas && isLoaded && (
          <CanvasLayer source={gradedCanvas} opacity={showOriginal ? 0 : intensity / 100} />
        )}

        {/* Loading placeholder - subtle pulse while image loads */}
        {!isLoaded && (
          <div className="absolute inset-0 flex items-center justify-center animate-pulse">
            <div className="w-12 h-12 rounded-full bg-muted-foreground/10" />
          </div>
        )}

        {/* File name overlay at bottom - semi-transparent */}
        {displayName && (
          <div
            className={cn(
              "absolute bottom-0 left-0 right-0 px-3 sm:px-4 py-2 sm:py-3 bg-gradient-to-t from-black/50 to-transparent",
              "transition-opacity duration-200",
              // On desktop: fade in on hover; on mobile: always visible
              "opacity-100 md:opacity-0 md:group-hover:opacity-100"
            )}
          >
            <span className="text-xs sm:text-sm text-white/80 truncate block">
              {displayName}
            </span>
          </div>
        )}

        {/* Processing indicator - inside the rounded container */}
        <ProcessingIndicator isVisible={isProcessing} processingKey={processingKey} />
      </div>
    </div>
  )
}
