import { useState, useEffect, useCallback } from "react"
import { Shell } from "@/components/layout/Shell"
import { Button } from "@/components/ui/button"
import { DropZone } from "@/components/upload/DropZone"
import { ImagePreview } from "@/components/preview/ImagePreview"
import { LooksGallery } from "@/components/looks/LooksGallery"
import { IntensitySlider } from "@/components/controls/IntensitySlider"
import { ExportPanel } from "@/components/export/ExportPanel"
import { useImageUpload } from "@/hooks/useImageUpload"
import { useColorTransfer } from "@/hooks/useColorTransfer"
import { cn } from "@/lib/utils"

function App() {
  const { image, imageUrl, isLoading, error, warning, uploadImage, clearImage } = useImageUpload()
  const {
    selectedLook,
    intensity,
    processedImageUrl,
    isProcessing,
    selectLook,
    setIntensity,
    reset: resetColorTransfer,
    getProcessedCanvas,
  } = useColorTransfer(imageUrl)

  // Gallery and export panel visibility state
  const [showGallery, setShowGallery] = useState(false)
  const [showExportPanel, setShowExportPanel] = useState(false)

  // Close panels on Escape key
  const handleEscape = useCallback((e: KeyboardEvent) => {
    if (e.key === "Escape") {
      if (showGallery) setShowGallery(false)
      if (showExportPanel) setShowExportPanel(false)
    }
  }, [showGallery, showExportPanel])

  useEffect(() => {
    document.addEventListener("keydown", handleEscape)
    return () => document.removeEventListener("keydown", handleEscape)
  }, [handleEscape])

  // Display the processed image when available, otherwise show original
  const displayImageUrl = processedImageUrl || imageUrl

  // Handle clear - reset both upload and color transfer state
  const handleClear = () => {
    resetColorTransfer()
    clearImage()
    setShowGallery(false)
    setShowExportPanel(false)
  }

  // Handle look selection
  const handleSelectLook = (look: typeof selectedLook) => {
    if (look) {
      selectLook(look)
    }
  }

  return (
    <Shell>
      <div className="w-full max-w-4xl flex flex-col items-center gap-6">
        {/* Transition container for smooth swap between DropZone and ImagePreview */}
        <div className="w-full transition-opacity duration-300">
          {!imageUrl ? (
            <DropZone
              onFileSelect={uploadImage}
              isLoading={isLoading}
              error={error}
            />
          ) : (
            <div className="relative" aria-busy={isProcessing} aria-live="polite">
              <ImagePreview
                src={displayImageUrl!}
                fileName={image?.name}
                onClear={handleClear}
                className={cn(
                  // Add subtle pulse effect while processing
                  isProcessing && "animate-pulse"
                )}
              />
              {/* Processing indicator overlay */}
              {isProcessing && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="bg-background/80 backdrop-blur-sm rounded-lg px-4 py-2 shadow-sm">
                    <span className="text-sm text-muted-foreground">Processing...</span>
                  </div>
                </div>
              )}
              {/* Screen reader announcement for processing state */}
              <span className="sr-only" role="status">
                {isProcessing ? "Processing image, please wait..." : ""}
              </span>
            </div>
          )}
        </div>

        {/* Warning message for large images */}
        {warning && imageUrl && (
          <div className="w-full max-w-md text-center text-sm text-amber-600 bg-amber-50 rounded-lg px-4 py-2 animate-fade-in" role="status">
            {warning}
          </div>
        )}

        {/* Controls section - shown when image is loaded */}
        {imageUrl && (
          <div className="w-full flex flex-col items-center gap-6">
            {/* Intensity slider - enabled when look is selected */}
            <IntensitySlider
              value={intensity}
              onChange={setIntensity}
              disabled={!selectedLook}
            />

            {/* Action buttons */}
            <div className="flex gap-3">
              {/* Browse Looks button - toggles gallery */}
              <Button
                variant={showGallery ? "default" : "ghost"}
                onClick={() => {
                  setShowGallery(!showGallery)
                  if (!showGallery) setShowExportPanel(false)
                }}
                className="transition-all duration-200"
              >
                {showGallery ? "Hide Looks" : "Browse Looks"}
              </Button>

              {/* Export button - visible when image is processed, disabled while processing */}
              {processedImageUrl && (
                <Button
                  variant={showExportPanel ? "default" : "ghost"}
                  onClick={() => {
                    if (!isProcessing) {
                      setShowExportPanel(!showExportPanel)
                      if (!showExportPanel) setShowGallery(false)
                    }
                  }}
                  disabled={isProcessing}
                  title={isProcessing ? "Wait for processing to complete" : undefined}
                  className="transition-all duration-200"
                >
                  {showExportPanel ? "Hide Export" : "Export"}
                </Button>
              )}
            </div>

            {/* Looks gallery - shown when toggled */}
            {showGallery && (
              <div className="w-full animate-in fade-in slide-in-from-bottom-2 duration-300">
                <LooksGallery
                  onSelectLook={handleSelectLook}
                  selectedLookId={selectedLook?.id}
                />
              </div>
            )}

            {/* Export panel - shown when toggled */}
            {showExportPanel && (
              <div className="w-full animate-in fade-in slide-in-from-bottom-2 duration-300">
                <ExportPanel
                  sourceCanvas={getProcessedCanvas()}
                  onClose={() => setShowExportPanel(false)}
                  disabled={!processedImageUrl}
                />
              </div>
            )}
          </div>
        )}

        {/* Browse Looks button - shown when no image (for discovery) */}
        {!imageUrl && (
          <div className="w-full flex flex-col items-center gap-6">
            <Button
              variant={showGallery ? "default" : "ghost"}
              onClick={() => setShowGallery(!showGallery)}
            >
              {showGallery ? "Hide Looks" : "Browse Looks"}
            </Button>

            {/* Looks gallery - preview before upload */}
            {showGallery && (
              <div className="w-full animate-in fade-in slide-in-from-bottom-2 duration-300">
                <LooksGallery
                  onSelectLook={handleSelectLook}
                  selectedLookId={selectedLook?.id}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </Shell>
  )
}

export default App
