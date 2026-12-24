import { useState, useRef, useCallback, useEffect, useId } from "react"
import { cn } from "@/lib/utils"

interface DropZoneProps {
  onFileSelect: (file: File) => void
  isLoading?: boolean
  error?: string | null
  className?: string
}

export function DropZone({ onFileSelect, isLoading, error, className }: DropZoneProps) {
  const [isDragOver, setIsDragOver] = useState(false)
  const [showError, setShowError] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const errorId = useId()
  const statusId = useId()

  // Show error state briefly then reset
  useEffect(() => {
    if (error) {
      setShowError(true)
      const timer = setTimeout(() => {
        setShowError(false)
      }, 3000)
      return () => clearTimeout(timer)
    }
  }, [error])

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    // Only set to false if leaving the drop zone entirely
    if (e.currentTarget.contains(e.relatedTarget as Node)) {
      return
    }
    setIsDragOver(false)
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(false)

    const files = e.dataTransfer.files
    if (files && files.length > 0) {
      onFileSelect(files[0])
    }
  }, [onFileSelect])

  const handleClick = useCallback(() => {
    inputRef.current?.click()
  }, [])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    // Trigger file picker on Enter or Space
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      inputRef.current?.click()
    }
  }, [])

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      onFileSelect(files[0])
    }
    // Reset input so same file can be selected again
    e.target.value = ""
  }, [onFileSelect])

  // Determine current visual state
  const isErrorState = showError && error
  const isDragging = isDragOver && !isLoading && !isErrorState

  // Status text for screen reader announcements
  const statusText = isLoading
    ? "Processing..."
    : isDragging
    ? "Release to upload"
    : isErrorState
    ? error
    : null

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Upload a photo or video, drag and drop or click to browse"
      aria-describedby={isErrorState ? errorId : undefined}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className={cn(
        // Base styles - mobile-first with 44px min touch area
        "relative w-full aspect-[4/3] flex flex-col items-center justify-center gap-2 sm:gap-3 rounded-xl border-2 border-dashed cursor-pointer",
        // Smooth transitions for all states
        "transition-all duration-200 ease-out",
        // Touch-friendly min height on mobile
        "min-h-[200px] sm:min-h-0",
        // Default state
        "border-border bg-secondary/30 hover:border-accent/50 hover:bg-secondary/50",
        // Drag over state - warm glow effect with scale
        isDragging && "border-accent bg-accent/5 scale-[1.02] shadow-lg shadow-accent/10",
        // Loading state
        isLoading && "animate-pulse cursor-wait border-accent/50",
        // Error state with shake animation
        isErrorState && "border-destructive bg-destructive/5 animate-shake",
        // Focus visible styles for keyboard navigation
        "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className
      )}
    >
      {/* Screen reader live region for status announcements */}
      <span id={statusId} className="sr-only" aria-live="polite" aria-atomic="true">
        {statusText}
      </span>
      {/* Hidden file input */}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,video/*"
        onChange={handleInputChange}
        className="hidden"
      />

      {/* Upload icon - responsive sizing */}
      <svg
        className={cn(
          "w-10 h-10 sm:w-12 sm:h-12 transition-all duration-200",
          isDragging ? "text-accent scale-110" : "text-muted-foreground/50",
          isErrorState && "text-destructive/50",
          isLoading && "text-accent/50"
        )}
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.5}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
        />
      </svg>

      {/* Text content - responsive text sizing */}
      <div className="text-center px-4">
        {isLoading ? (
          <p className="text-muted-foreground text-base sm:text-lg">Processing...</p>
        ) : isErrorState ? (
          <p id={errorId} role="alert" className="text-destructive text-base sm:text-lg">{error}</p>
        ) : isDragging ? (
          <p className="text-accent text-base sm:text-lg font-medium">Release to upload</p>
        ) : (
          <>
            <p className="text-muted-foreground text-base sm:text-lg">Drop your photo or video here</p>
            <p className="text-muted-foreground/60 text-xs sm:text-sm mt-1">or click to browse</p>
          </>
        )}
      </div>

      {/* Subtle format hint - responsive text */}
      {!isLoading && !isErrorState && !isDragging && (
        <p className="text-muted-foreground/40 text-[10px] sm:text-xs">JPG or PNG up to 50MB, or a video clip</p>
      )}
    </div>
  )
}
