import { cn } from "@/lib/utils"

interface ShellProps {
  children: React.ReactNode
  /** Desktop sidebar content (hidden on mobile) */
  sidebar?: React.ReactNode
  /** Action buttons to show at top-right of main content area */
  actions?: React.ReactNode
  className?: string
}

export function Shell({ children, sidebar, actions, className }: ShellProps) {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Slim top bar - max 48px height, responsive padding */}
      <header className="h-12 flex items-center justify-between px-4 sm:px-6 border-b border-border/50 flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <svg width="20" height="20" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <rect x="4" y="4" width="16" height="16" rx="4" fill="currentColor" opacity="0.4"/>
            <rect x="12" y="12" width="16" height="16" rx="4" fill="currentColor"/>
          </svg>
          <span className="text-sm font-medium text-muted-foreground tracking-wide">
            Color Grader
          </span>
        </div>
        {/* Action buttons in header on mobile */}
        {actions && (
          <div className="flex items-center gap-2 md:hidden">
            {actions}
          </div>
        )}
      </header>

      {/* Main layout with optional sidebar */}
      <div className="flex-1 flex">
        {/* Main content area - adjusts when sidebar present */}
        <main
          className={cn(
            "flex-1 flex flex-col p-4 sm:p-6 md:p-8 relative",
            // Remove right padding on desktop when sidebar is present
            sidebar && "md:pr-0",
            // Safe area padding for notched phones
            "pb-[max(1rem,env(safe-area-inset-bottom))]",
            className
          )}
        >
          {/* Action buttons at top-right - desktop only */}
          {actions && (
            <div className="hidden md:flex absolute top-8 right-8 z-20 items-center gap-2">
              {actions}
            </div>
          )}
          {/* Centered content */}
          <div className="flex-1 flex items-center justify-center">
            {children}
          </div>
        </main>

        {/* Desktop sidebar - hidden on mobile */}
        {sidebar && (
          <div className="hidden md:flex flex-shrink-0 h-[calc(100vh-3rem)] sticky top-12">
            {sidebar}
          </div>
        )}
      </div>
    </div>
  )
}
