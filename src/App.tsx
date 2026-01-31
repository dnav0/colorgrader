import { Shell } from "@/components/layout/Shell"

function App() {
  return (
    <Shell>
      {/* Placeholder for image preview area - takes 70-90% of available space */}
      <div className="w-full max-w-4xl aspect-[4/3] flex items-center justify-center rounded-xl border-2 border-dashed border-border transition-all duration-200 hover:border-accent/50">
        <p className="text-muted-foreground text-lg">
          Drop your photo here
        </p>
      </div>
    </Shell>
  )
}

export default App
