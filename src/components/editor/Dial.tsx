import { useRef } from "react"
import { cn } from "@/lib/utils"

interface DialProps {
  label: string
  value: number
  min: -100 | 0
  onChange: (value: number) => void
  onSettle: () => void
}

const PIXELS_PER_STEP = 2.8

/**
 * A ruler that slides under a fixed mark, like the dial on a camera. The whole
 * width can be dragged, so there is no small handle to catch with a thumb.
 */
export function Dial({ label, value, min, onChange, onSettle }: DialProps) {
  const drag = useRef<{ x: number; value: number } | null>(null)
  const ticks = Array.from({ length: (100 - min) / 5 + 1 }, (_, i) => min + i * 5)

  const set = (next: number) => {
    const rounded = Math.round(Math.min(100, Math.max(min, next)))
    // Zero is easy to find again: it holds for a few steps, and ticks if it can
    const settled = Math.abs(rounded) < 4 ? 0 : rounded
    if (settled === value) return
    if (settled === 0 && drag.current) navigator.vibrate?.(8)
    onChange(settled)
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={100}
      aria-valuenow={value}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { x: e.clientX, value }
      }}
      onPointerMove={(e) => {
        if (drag.current) set(drag.current.value - (e.clientX - drag.current.x) / PIXELS_PER_STEP)
      }}
      onPointerUp={() => {
        drag.current = null
        onSettle()
      }}
      onPointerCancel={() => {
        drag.current = null
        onSettle()
      }}
      onDoubleClick={() => {
        onChange(0)
        onSettle()
      }}
      onKeyDown={(e) => {
        const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key]
        if (!step && e.key !== "Home") return
        e.preventDefault()
        onChange(e.key === "Home" ? 0 : Math.min(100, Math.max(min, value + (step ?? 0))))
      }}
      onKeyUp={onSettle}
      className={cn(
        "relative h-14 w-full overflow-hidden touch-none select-none cursor-grab active:cursor-grabbing",
        "[mask-image:linear-gradient(to_right,transparent,black_22%,black_78%,transparent)]"
      )}
    >
      <div
        className="absolute left-1/2 bottom-2.5 h-8"
        style={{ transform: `translateX(${-value * PIXELS_PER_STEP}px)` }}
      >
        {ticks.map((tick) => (
          <span
            key={tick}
            className={cn(
              "absolute bottom-0 w-px",
              tick % 25 === 0 ? "h-4 bg-text/80" : "h-2.5 bg-text/35"
            )}
            style={{ left: tick * PIXELS_PER_STEP }}
          />
        ))}
        {/* Where nothing is changed */}
        <span className="absolute -bottom-2 size-1 -translate-x-1/2 rounded-full bg-text" />
      </div>
      <span
        className={cn(
          "absolute left-1/2 bottom-2.5 h-7 w-0.5 -translate-x-1/2 rounded-full transition-colors",
          value === 0 ? "bg-text" : "bg-mark"
        )}
      />
    </div>
  )
}
