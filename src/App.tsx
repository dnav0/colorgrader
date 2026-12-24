import { useState, useEffect, useCallback, useRef, lazy, Suspense } from "react"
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

/** Video support is a separate download, so photos stay quick to open */
const VideoWorkspace = lazy(() => import("@/components/video/VideoWorkspace"))

function App() {
  const { image, imageUrl, isLoading, error, uploadImage, clearImage } = useImageUpload()
  const {
    selectedLook,
    intensity,
    gradedCanvas,
    exportSize,
    isProcessing,
    selectLook,
    setIntensity,
    reset: resetColorTransfer,
    renderFullSize,
  } = useColorTransfer(imageUrl)

  const [video, setVideo] = useState<{ file: File; url: string } | null>(null)
  const hasMedia = !!imageUrl || !!video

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
    if (video) URL.revokeObjectURL(video.url)
    setVideo(null)
    resetColorTransfer()
    clearImage()
    setShowExportPanel(false)
  }

  const handleFile = (file: File) => {
    if (file.type.startsWith("video/")) setVideo({ file, url: URL.createObjectURL(file) })
    else uploadImage(file)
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
        hasMedia && (
          <>
            <Button
              variant="outline"
              size="default"
              onClick={handleClear}
              title="Choose another photo or video"
              className="gap-2"
            >
              <ImagePlus className="w-4 h-4" />
              <span className="hidden sm:inline">New</span>
            </Button>
            {gradedCanvas && (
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
                        size={exportSize}
                        renderImage={renderFullSize}
                        onClose={() => setShowExportPanel(false)}
                        disabled={isProcessing}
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
          {video ? (
            <Suspense fallback={<div className="w-full aspect-[4/3] rounded-xl bg-secondary/30 animate-pulse" />}>
              <VideoWorkspace
                key={video.url}
                file={video.file}
                url={video.url}
                look={selectedLook}
                intensity={intensity}
                onIntensityChange={setIntensity}
              />
            </Suspense>
          ) : !imageUrl ? (
            <DropZone
              onFileSelect={handleFile}
              isLoading={isLoading}
              error={error}
            />
          ) : (
            <div className="relative" aria-busy={isProcessing} aria-live="polite">
              <ImagePreview
                originalSrc={imageUrl!}
                gradedCanvas={gradedCanvas}
                intensity={intensity}
                fileName={image?.name}
                isProcessing={isProcessing}
                processingKey={selectedLook?.id}
              />
              {/* Screen reader announcement for processing state */}
              <span className="sr-only" role="status">
                {isProcessing ? "Matching colors, please wait..." : ""}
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
