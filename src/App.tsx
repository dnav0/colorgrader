import { useState } from "react"
import { Shell } from "@/components/layout/Shell"
import { Button } from "@/components/ui/button"
import { DropZone } from "@/components/upload/DropZone"
import { ImagePreview } from "@/components/preview/ImagePreview"
import { LooksGallery } from "@/components/looks/LooksGallery"
import { IntensitySlider } from "@/components/controls/IntensitySlider"
import { useImageUpload } from "@/hooks/useImageUpload"
import { useColorTransfer } from "@/hooks/useColorTransfer"
import { cn } from "@/lib/utils"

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
  } = useColorTransfer(imageUrl)

  // Gallery visibility state
  const [showGallery, setShowGallery] = useState(false)

  // Display the processed image when available, otherwise show original
  const displayImageUrl = processedImageUrl || imageUrl

  // Handle clear - reset both upload and color transfer state
  const handleClear = () => {
    resetColorTransfer()
    clearImage()
    setShowGallery(false)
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
            <div className="relative">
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

            {/* Browse Looks button - toggles gallery */}
            <Button
              variant={showGallery ? "default" : "ghost"}
              onClick={() => setShowGallery(!showGallery)}
              className="transition-all duration-200"
            >
              {showGallery ? "Hide Looks" : "Browse Looks"}
            </Button>

            {/* Looks gallery - shown when toggled */}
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
