import { Shell } from "@/components/layout/Shell"
import { Button } from "@/components/ui/button"

function App() {
  return (
    <Shell>
      {/* Placeholder for image preview area - takes 70-90% of available space */}
      <div className="w-full max-w-4xl flex flex-col items-center gap-6">
        <div className="w-full aspect-[4/3] flex items-center justify-center rounded-xl border-2 border-dashed border-border transition-all duration-200 hover:border-accent/50">
          <p className="text-muted-foreground text-lg">
            Drop your photo here
          </p>
        </div>
        {/* Button demonstration */}
        <div className="flex gap-3">
          <Button>Upload Photo</Button>
          <Button variant="ghost">Browse Looks</Button>
        </div>
      </div>
    </Shell>
  )
}

export default App
