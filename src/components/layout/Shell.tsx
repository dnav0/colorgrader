import { cn } from "@/lib/utils"

interface ShellProps {
  children: React.ReactNode
  className?: string
}

export function Shell({ children, className }: ShellProps) {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Slim top bar - max 48px height, responsive padding */}
      <header className="h-12 flex items-center px-4 sm:px-6 border-b border-border/50">
        <h1 className="text-sm font-medium text-muted-foreground tracking-wide">
          ColorMatch Pro
        </h1>
      </header>

      {/* Main content area - image dominant, mobile-first padding */}
      <main
        className={cn(
          "flex-1 flex items-center justify-center p-4 sm:p-6 md:p-8",
          // Safe area padding for notched phones
          "pb-[max(1rem,env(safe-area-inset-bottom))]",
          className
        )}
      >
        {children}
      </main>
    </div>
  )
}
