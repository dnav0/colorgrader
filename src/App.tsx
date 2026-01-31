import { Shell } from "@/components/layout/Shell"
import { Button } from "@/components/ui/button"
import { DropZone } from "@/components/upload/DropZone"
import { ImagePreview } from "@/components/preview/ImagePreview"
import { useImageUpload } from "@/hooks/useImageUpload"

function App() {
  const { image, imageUrl, isLoading, error, uploadImage, clearImage } = useImageUpload()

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
            <ImagePreview
              src={imageUrl}
              fileName={image?.name}
              onClear={clearImage}
            />
          )}
        </div>

        {/* Browse Looks button - shown when no image (for Phase 3) */}
        {!imageUrl && (
          <div className="flex gap-3">
            <Button variant="ghost">Browse Looks</Button>
          </div>
        )}
      </div>
    </Shell>
  )
}

export default App
