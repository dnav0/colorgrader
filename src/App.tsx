import { Shell } from "@/components/layout/Shell"
import { Button } from "@/components/ui/button"
import { DropZone } from "@/components/upload/DropZone"
import { useImageUpload } from "@/hooks/useImageUpload"

function App() {
  const { image, imageUrl, isLoading, error, uploadImage, clearImage } = useImageUpload()

  return (
    <Shell>
      <div className="w-full max-w-4xl flex flex-col items-center gap-6">
        {/* Show DropZone when no image, or uploaded state when image exists */}
        {!imageUrl ? (
          <DropZone
            onFileSelect={uploadImage}
            isLoading={isLoading}
            error={error}
          />
        ) : (
          <div className="w-full aspect-[4/3] flex items-center justify-center rounded-xl border border-border bg-secondary/30">
            <p className="text-foreground text-lg">
              Image uploaded: {image?.name}
            </p>
          </div>
        )}

        {/* Action buttons */}
        <div className="flex gap-3">
          {imageUrl ? (
            <Button onClick={clearImage} variant="ghost">
              Clear
            </Button>
          ) : (
            <Button variant="ghost">Browse Looks</Button>
          )}
        </div>
      </div>
    </Shell>
  )
}

export default App
