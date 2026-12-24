import { useState, useEffect, useRef, useId } from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { IG_PRESETS, exportImage } from "@/lib/export"
import type { CropPreset } from "@/lib/export"

interface ExportPanelProps {
  /** Pixel size of the full-resolution image */
  size: { width: number; height: number } | null
  /** Renders the graded photo at full resolution */
  renderImage: () => Promise<HTMLCanvasElement>
  /** Close the export panel */
  onClose: () => void
  /** Disable export when no processed image */
  disabled?: boolean
  /** Additional CSS classes */
  className?: string
}

type ImageFormat = "png" | "jpeg"

/**
 * Export panel with VSCO-style minimal interface
 *
 * Features:
 * - Format toggle: PNG (Lossless) / JPEG (Smaller)
 * - Quality slider for JPEG (0-100%)
 * - IG crop presets: Original, Square, Portrait, Tall, Story
 * - Large Export button
 * - Estimated file size display
 */
export function ExportPanel({
  size,
  renderImage,
  onClose,
  disabled = false,
  className,
}: ExportPanelProps) {
  const [format, setFormat] = useState<ImageFormat>("jpeg")
  const [quality, setQuality] = useState(92)
  const [selectedPreset, setSelectedPreset] = useState<CropPreset | null>(null)
  const [isExporting, setIsExporting] = useState(false)
  const [exportSuccess, setExportSuccess] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const formatGroupId = useId()
  const cropGroupId = useId()

  // Focus first interactive element when panel opens
  useEffect(() => {
    const firstButton = panelRef.current?.querySelector("button")
    firstButton?.focus()
  }, [])

  // Handle Escape key to close panel
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose()
      }
    }
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [onClose])

  // Estimate file size based on format and canvas dimensions
  const estimateSize = (): string => {
    if (!size) return "—"

    const pixels = size.width * size.height

    // Rough estimates: JPEG at 92% ~ 0.5 bytes/pixel, PNG ~ 1.5 bytes/pixel
    let bytes: number
    if (format === "jpeg") {
      bytes = pixels * 0.5 * (quality / 100)
    } else {
      bytes = pixels * 1.5
    }

    // Account for crop preset reducing size
    if (selectedPreset) {
      const presetPixels = selectedPreset.width * selectedPreset.height
      const originalPixels = pixels
      const ratio = Math.min(1, presetPixels / originalPixels)
      bytes = bytes * ratio
    }

    if (bytes < 1024) {
      return `~${Math.round(bytes)} B`
    } else if (bytes < 1024 * 1024) {
      return `~${Math.round(bytes / 1024)} KB`
    } else {
      return `~${(bytes / (1024 * 1024)).toFixed(1)} MB`
    }
  }

  const handleExport = async () => {
    if (!size || disabled) return

    setIsExporting(true)
    setExportSuccess(false)
    setExportError(null)
    try {
      await exportImage(await renderImage(), {
        format,
        quality,
        preset: selectedPreset ?? undefined,
      })
      // Show success feedback
      setExportSuccess(true)
      setTimeout(() => setExportSuccess(false), 2000)
    } catch (error) {
      console.error("Export failed:", error)
      setExportError("Export failed. Please try again.")
      setTimeout(() => setExportError(null), 3000)
    } finally {
      setIsExporting(false)
    }
  }

  const presetOptions = [
    { preset: null, label: "Original" },
    ...IG_PRESETS.map((p) => ({ preset: p, label: p.label })),
  ]

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Export image options"
      className={cn(
        "w-[calc(100vw-2rem)] sm:w-[420px] p-4 sm:p-6 rounded-xl bg-card border border-border shadow-lg",
        className
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-medium text-foreground">Export</h2>
        <button
          onClick={onClose}
          className="text-muted-foreground hover:text-foreground transition-colors p-1"
          aria-label="Close export panel"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      {/* Format Toggle - Radio Group */}
      <div className="mb-6">
        <div id={formatGroupId} className="block text-sm font-medium text-foreground mb-2">
          Format
        </div>
        <div role="radiogroup" aria-labelledby={formatGroupId} className="flex gap-2">
          <button
            type="button"
            role="radio"
            aria-checked={format === "jpeg"}
            onClick={() => setFormat("jpeg")}
            className={cn(
              "flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all",
              "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              format === "jpeg"
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            )}
          >
            JPEG
            <span className="block text-xs opacity-70">Smaller</span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={format === "png"}
            onClick={() => setFormat("png")}
            className={cn(
              "flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all",
              "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              format === "png"
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            )}
          >
            PNG
            <span className="block text-xs opacity-70">Lossless</span>
          </button>
        </div>
      </div>

      {/* Quality Slider - Only for JPEG */}
      {format === "jpeg" && (
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <label
              htmlFor="quality-slider"
              className="text-sm font-medium text-foreground"
            >
              Quality
            </label>
            <span className="text-sm tabular-nums text-muted-foreground">
              {quality}%
            </span>
          </div>
          <input
            id="quality-slider"
            type="range"
            min={10}
            max={100}
            value={quality}
            onChange={(e) => setQuality(Number(e.target.value))}
            className={cn(
              "w-full h-2 rounded-full appearance-none cursor-pointer",
              "bg-muted",
              "[&::-webkit-slider-thumb]:appearance-none",
              "[&::-webkit-slider-thumb]:w-5",
              "[&::-webkit-slider-thumb]:h-5",
              "[&::-webkit-slider-thumb]:rounded-full",
              "[&::-webkit-slider-thumb]:bg-primary",
              "[&::-webkit-slider-thumb]:shadow-md",
              "[&::-webkit-slider-thumb]:transition-transform",
              "[&::-webkit-slider-thumb]:duration-150",
              "[&::-webkit-slider-thumb]:hover:scale-110",
              "[&::-moz-range-thumb]:appearance-none",
              "[&::-moz-range-thumb]:w-5",
              "[&::-moz-range-thumb]:h-5",
              "[&::-moz-range-thumb]:rounded-full",
              "[&::-moz-range-thumb]:bg-primary",
              "[&::-moz-range-thumb]:border-0",
              "[&::-moz-range-thumb]:shadow-md",
              "[&::-moz-range-track]:bg-muted",
              "[&::-moz-range-track]:rounded-full",
              "[&::-moz-range-track]:h-2",
              "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            )}
          />
        </div>
      )}

      {/* Crop Preset Buttons - Radio Group */}
      <div className="mb-6">
        <div id={cropGroupId} className="block text-sm font-medium text-foreground mb-2">
          Crop
        </div>
        <div role="radiogroup" aria-labelledby={cropGroupId} className="flex flex-wrap gap-2">
          {presetOptions.map(({ preset, label }) => (
            <button
              key={preset?.id ?? "original"}
              type="button"
              role="radio"
              aria-checked={(selectedPreset?.id ?? null) === (preset?.id ?? null)}
              onClick={() => setSelectedPreset(preset)}
              className={cn(
                "py-1.5 px-3 rounded-lg text-xs font-medium transition-all",
                "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                (selectedPreset?.id ?? null) === (preset?.id ?? null)
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Estimated Size */}
      <div className="mb-6 text-center">
        <span className="text-sm text-muted-foreground">
          Estimated size: <span className="font-medium">{estimateSize()}</span>
        </span>
      </div>

      {/* Error message */}
      {exportError && (
        <div className="mb-4 text-center text-sm text-destructive bg-destructive/10 rounded-lg px-4 py-2 animate-fade-in" role="alert">
          {exportError}
        </div>
      )}

      {/* Export Button with Success Feedback */}
      <Button
        onClick={handleExport}
        disabled={disabled || !size || isExporting}
        aria-busy={isExporting}
        className={cn(
          "w-full py-3 text-base font-medium",
          exportSuccess && "bg-green-600 hover:bg-green-600"
        )}
        size="lg"
      >
        {isExporting ? "Exporting..." : exportSuccess ? "Downloaded!" : "Export Image"}
      </Button>

      {/* Screen reader status announcement */}
      <div role="status" className="sr-only" aria-live="polite">
        {exportSuccess && "Image exported successfully"}
        {exportError && exportError}
      </div>
    </div>
  )
}
