import { useState, useEffect, useCallback, useRef } from "react"
import { Shell } from "@/components/layout/Shell"
import { Button } from "@/components/ui/button"
import { DropZone } from "@/components/upload/DropZone"
import { ImagePreview } from "@/components/preview/ImagePreview"
import { LooksSidebar } from "@/components/looks/LooksSidebar"
import { LooksMobileGallery } from "@/components/looks/LooksMobileGallery"
import { IntensitySlider } from "@/components/controls/IntensitySlider"
import { ExportPanel } from "@/components/export/ExportPanel"
import { useImageUpload } from "@/hooks/useImageUpload"
import { useColorTransfer } from "@/hooks/useColorTransfer"
import { cn } from "@/lib/utils"
import { Download, ImagePlus } from "lucide-react"

function App() {
  const { image, imageUrl, isLoading, error, uploadImage, clearImage } = useImageUpload()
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

  // Export panel visibility state
  const [showExportPanel, setShowExportPanel] = useState(false)
  const exportButtonRef = useRef<HTMLButtonElement>(null)

  // Close export panel on Escape key
  const handleEscape = useCallback((e: KeyboardEvent) => {
    if (e.key === "Escape") {
      if (showExportPanel) setShowExportPanel(false)
    }
  }, [showExportPanel])

  useEffect(() => {
    document.addEventListener("keydown", handleEscape)
    return () => document.removeEventListener("keydown", handleEscape)
  }, [handleEscape])

  // Handle clear - reset both upload and color transfer state
  const handleClear = () => {
    resetColorTransfer()
    clearImage()
    setShowExportPanel(false)
  }

  // Handle look selection
  const handleSelectLook = (look: typeof selectedLook) => {
    if (look) {
      selectLook(look)
    }
  }

  return (
    <Shell
      sidebar={
        <LooksSidebar
          onSelectLook={handleSelectLook}
          selectedLookId={selectedLook?.id}
        />
      }
      actions={
        imageUrl && (
          <>
            <Button
              variant="outline"
              size="default"
              onClick={handleClear}
              title="Select a new image"
              className="gap-2"
            >
              <ImagePlus className="w-4 h-4" />
              <span className="hidden sm:inline">New Image</span>
            </Button>
            {processedImageUrl && (
              <div className="relative">
                <Button
                  ref={exportButtonRef}
                  variant={showExportPanel ? "default" : "secondary"}
                  size="default"
                  onClick={() => {
                    if (!isProcessing) {
                      setShowExportPanel(!showExportPanel)
                    }
                  }}
                  disabled={isProcessing}
                  title={isProcessing ? "Wait for processing to complete" : "Export image"}
                  className={cn(
                    "gap-2",
                    !showExportPanel && "bg-accent hover:bg-accent/90 text-accent-foreground"
                  )}
                >
                  <Download className="w-4 h-4" />
                  <span className="hidden sm:inline">Export</span>
                </Button>
                {/* Export panel dropdown */}
                {showExportPanel && (
                  <>
                    {/* Backdrop to close on click outside */}
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setShowExportPanel(false)}
                    />
                    <div className="absolute top-full right-0 mt-2 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                      <ExportPanel
                        sourceCanvas={getProcessedCanvas()}
                        onClose={() => setShowExportPanel(false)}
                        disabled={!processedImageUrl}
                      />
                    </div>
                  </>
                )}
              </div>
            )}
          </>
        )
      }
    >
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
                originalSrc={imageUrl!}
                processedSrc={processedImageUrl}
                fileName={image?.name}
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

        {/* Controls section - shown when image is loaded */}
        {imageUrl && (
          <div className="w-full flex flex-col items-center gap-6">
            {/* Intensity slider - enabled when look is selected */}
            <IntensitySlider
              value={intensity}
              onChange={setIntensity}
              disabled={!selectedLook}
            />
          </div>
        )}

        {/* Mobile gallery - always visible at bottom of content */}
        <div className="md:hidden w-full mt-4">
          <LooksMobileGallery
            onSelectLook={handleSelectLook}
            selectedLookId={selectedLook?.id}
          />
        </div>
      </div>
    </Shell>
  )
}

export default App
