import { cn } from "@/lib/utils"

interface ShellProps {
  children: React.ReactNode
  className?: string
}

export function Shell({ children, className }: ShellProps) {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Slim top bar - max 48px height */}
      <header className="h-12 flex items-center px-6 border-b border-border/50">
        <h1 className="text-sm font-medium text-muted-foreground tracking-wide">
          ColorMatch Pro
        </h1>
      </header>

      {/* Main content area - image dominant, generous padding */}
      <main
        className={cn(
          "flex-1 flex items-center justify-center p-6 md:p-8",
          className
        )}
      >
        {children}
      </main>
    </div>
  )
}
