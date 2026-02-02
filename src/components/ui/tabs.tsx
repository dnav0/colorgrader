import * as React from "react"
import * as TabsPrimitive from "@radix-ui/react-tabs"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

// Context for animated tabs
interface TabsContextValue {
  activeTab: string
  setActiveTab: (value: string) => void
  registerTab: (value: string, element: HTMLButtonElement | null) => void
  tabRects: Map<string, DOMRect>
  listRect: DOMRect | null
}

const TabsContext = React.createContext<TabsContextValue | null>(null)

function useTabsContext() {
  const context = React.useContext(TabsContext)
  return context
}

function Tabs({
  className,
  orientation = "horizontal",
  defaultValue,
  value,
  onValueChange,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  const [activeTab, setActiveTabState] = React.useState(value || defaultValue || "")
  const [tabRects, setTabRects] = React.useState<Map<string, DOMRect>>(new Map())
  const [listRect, setListRect] = React.useState<DOMRect | null>(null)
  const tabElements = React.useRef<Map<string, HTMLButtonElement>>(new Map())
  const listRef = React.useRef<HTMLDivElement | null>(null)

  const setActiveTab = React.useCallback((newValue: string) => {
    setActiveTabState(newValue)
    onValueChange?.(newValue)
  }, [onValueChange])

  // Sync with controlled value
  React.useEffect(() => {
    if (value !== undefined) {
      setActiveTabState(value)
    }
  }, [value])

  const registerTab = React.useCallback((tabValue: string, element: HTMLButtonElement | null) => {
    if (element) {
      tabElements.current.set(tabValue, element)
    } else {
      tabElements.current.delete(tabValue)
    }
  }, [])

  // Update rects on mount, resize, and active tab change
  React.useEffect(() => {
    const updateRects = () => {
      const newRects = new Map<string, DOMRect>()
      tabElements.current.forEach((el, key) => {
        newRects.set(key, el.getBoundingClientRect())
      })
      setTabRects(newRects)

      if (listRef.current) {
        setListRect(listRef.current.getBoundingClientRect())
      }
    }

    updateRects()
    window.addEventListener("resize", updateRects)
    return () => window.removeEventListener("resize", updateRects)
  }, [activeTab])

  const contextValue = React.useMemo(() => ({
    activeTab,
    setActiveTab,
    registerTab,
    tabRects,
    listRect,
  }), [activeTab, setActiveTab, registerTab, tabRects, listRect])

  return (
    <TabsContext.Provider value={contextValue}>
      <TabsPrimitive.Root
        data-slot="tabs"
        data-orientation={orientation}
        orientation={orientation}
        value={activeTab}
        onValueChange={setActiveTab}
        className={cn(
          "group/tabs flex gap-2 data-[orientation=horizontal]:flex-col",
          className
        )}
        {...props}
      />
    </TabsContext.Provider>
  )
}

const tabsListVariants = cva(
  "rounded-lg p-[3px] group-data-[orientation=horizontal]/tabs:h-9 data-[variant=line]:rounded-none group/tabs-list text-muted-foreground inline-flex w-fit items-center justify-center group-data-[orientation=vertical]/tabs:h-fit group-data-[orientation=vertical]/tabs:flex-col",
  {
    variants: {
      variant: {
        default: "bg-muted",
        line: "gap-1 bg-transparent",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function TabsList({
  className,
  variant = "default",
  animated = false,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> &
  VariantProps<typeof tabsListVariants> & { animated?: boolean }) {
  const context = useTabsContext()
  const listRef = React.useRef<HTMLDivElement>(null)
  const [indicatorStyle, setIndicatorStyle] = React.useState<React.CSSProperties>({
    opacity: 0,
  })

  // Calculate indicator position using offsetLeft/offsetWidth (relative to parent)
  React.useEffect(() => {
    if (!animated || !listRef.current) return

    const updateIndicator = () => {
      const list = listRef.current
      if (!list) return

      const activeButton = list.querySelector(`[data-state="active"]`) as HTMLButtonElement
      if (!activeButton) return

      // Use offset properties which are relative to the offsetParent
      setIndicatorStyle({
        opacity: 1,
        width: activeButton.offsetWidth,
        height: activeButton.offsetHeight,
        transform: `translateX(${activeButton.offsetLeft}px)`,
      })
    }

    // Initial update with a small delay to ensure layout is complete
    const initialTimeout = setTimeout(updateIndicator, 0)

    // Use ResizeObserver for container resize handling
    const resizeObserver = new ResizeObserver(updateIndicator)
    resizeObserver.observe(listRef.current)

    return () => {
      clearTimeout(initialTimeout)
      resizeObserver.disconnect()
    }
  }, [animated, context?.activeTab])

  return (
    <TabsPrimitive.List
      ref={listRef}
      data-slot="tabs-list"
      data-variant={variant}
      data-animated={animated || undefined}
      className={cn(tabsListVariants({ variant }), "relative", className)}
      {...props}
    >
      {animated && (
        <div
          className="absolute top-[3px] left-0 rounded-md bg-accent/20 border border-accent/30 transition-all duration-300 ease-out pointer-events-none"
          style={indicatorStyle}
        />
      )}
      {props.children}
    </TabsPrimitive.List>
  )
}

function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:outline-ring text-foreground/60 hover:text-foreground dark:text-muted-foreground dark:hover:text-foreground relative inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center gap-1.5 rounded-md border border-transparent px-2 py-1 text-sm font-medium whitespace-nowrap transition-colors group-data-[orientation=vertical]/tabs:w-full group-data-[orientation=vertical]/tabs:justify-start focus-visible:ring-[3px] focus-visible:outline-1 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        // Default (non-animated) active styles
        "group-data-[variant=default]/tabs-list:data-[state=active]:shadow-sm group-data-[variant=line]/tabs-list:data-[state=active]:shadow-none",
        "group-data-[variant=line]/tabs-list:bg-transparent group-data-[variant=line]/tabs-list:data-[state=active]:bg-transparent dark:group-data-[variant=line]/tabs-list:data-[state=active]:border-transparent dark:group-data-[variant=line]/tabs-list:data-[state=active]:bg-transparent",
        "data-[state=active]:bg-background dark:data-[state=active]:text-foreground dark:data-[state=active]:border-input dark:data-[state=active]:bg-input/30 data-[state=active]:text-foreground",
        // Disable default active background/border when animated (the sliding indicator handles it)
        "group-data-[animated]/tabs-list:data-[state=active]:bg-transparent group-data-[animated]/tabs-list:data-[state=active]:border-transparent group-data-[animated]/tabs-list:data-[state=active]:shadow-none dark:group-data-[animated]/tabs-list:data-[state=active]:bg-transparent dark:group-data-[animated]/tabs-list:data-[state=active]:border-transparent",
        // Line variant underline
        "after:bg-foreground after:absolute after:opacity-0 after:transition-opacity group-data-[orientation=horizontal]/tabs:after:inset-x-0 group-data-[orientation=horizontal]/tabs:after:bottom-[-5px] group-data-[orientation=horizontal]/tabs:after:h-0.5 group-data-[orientation=vertical]/tabs:after:inset-y-0 group-data-[orientation=vertical]/tabs:after:-right-1 group-data-[orientation=vertical]/tabs:after:w-0.5 group-data-[variant=line]/tabs-list:data-[state=active]:after:opacity-100",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("flex-1 outline-none", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants }
