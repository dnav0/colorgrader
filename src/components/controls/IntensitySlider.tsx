import { useRef, useState, useEffect } from "react"
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useTransform,
} from "framer-motion"
import { Minus, Plus } from "lucide-react"
import { cn } from "@/lib/utils"

const MAX_OVERFLOW = 50

interface IntensitySliderProps {
  /** Current intensity value (0-100) */
  value: number
  /** Callback when value changes */
  onChange: (value: number) => void
  /** Disabled state when no look is selected */
  disabled?: boolean
  /** Additional CSS classes */
  className?: string
}

/**
 * Elastic intensity slider with rubber-band effect
 * Based on React Bits elastic slider
 */
export function IntensitySlider({
  value,
  onChange,
  disabled = false,
  className,
}: IntensitySliderProps) {
  const [internalValue, setInternalValue] = useState(value)
  const sliderRef = useRef<HTMLDivElement>(null)
  const [region, setRegion] = useState<"left" | "middle" | "right">("middle")
  const clientX = useMotionValue(0)
  const overflow = useMotionValue(0)

  // Sync internal value with prop
  useEffect(() => {
    setInternalValue(value)
  }, [value])

  // Track pointer position and calculate overflow
  useMotionValueEvent(clientX, "change", (latest) => {
    if (sliderRef.current) {
      const { left, right } = sliderRef.current.getBoundingClientRect()
      let newOverflow: number

      if (latest < left) {
        setRegion("left")
        newOverflow = left - latest
      } else if (latest > right) {
        setRegion("right")
        newOverflow = latest - right
      } else {
        setRegion("middle")
        newOverflow = 0
      }

      overflow.jump(decay(newOverflow, MAX_OVERFLOW))
    }
  })

  const handlePointerMove = (e: React.PointerEvent) => {
    if (disabled) return
    if (e.buttons > 0 && sliderRef.current) {
      const { left, width } = sliderRef.current.getBoundingClientRect()
      let newValue = ((e.clientX - left) / width) * 100

      newValue = Math.min(Math.max(newValue, 0), 100)
      setInternalValue(newValue)
      onChange(Math.round(newValue))
      clientX.jump(e.clientX)
    }
  }

  const handlePointerDown = (e: React.PointerEvent) => {
    if (disabled) return
    handlePointerMove(e)
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const handlePointerUp = () => {
    animate(overflow, 0, { type: "spring", bounce: 0.5 })
  }

  const getRangePercentage = () => {
    return Math.max(0, Math.min(100, internalValue))
  }

  return (
    <div className={cn("w-full max-w-md", className)}>
      {/* Slider with label and value on same row */}
      <div
        className={cn(
          "flex items-center gap-3 sm:gap-4",
          disabled && "opacity-50 pointer-events-none"
        )}
      >
        {/* Label on the left */}
        <label
          className={cn(
            "text-sm sm:text-base font-medium whitespace-nowrap",
            disabled ? "text-muted-foreground/50" : "text-foreground"
          )}
        >
          Intensity
        </label>

        {/* Elastic slider in the middle */}
        <div
          className="flex w-full min-w-0 touch-none select-none items-center justify-center gap-2 sm:gap-4"
        >
          {/* Left icon */}
          <motion.div
            animate={{
              scale: region === "left" ? [1, 1.4, 1] : 1,
              transition: { duration: 0.25 },
            }}
            style={{
              x: useTransform(() =>
                region === "left" ? -overflow.get() : 0
              ),
            }}
            className="text-muted-foreground"
          >
            <Minus className="w-6 h-6" />
          </motion.div>

          {/* Slider track */}
          <div
            ref={sliderRef}
            className={cn(
              "relative flex w-full max-w-[280px] flex-grow items-center py-5",
              "touch-none select-none",
              disabled ? "cursor-not-allowed" : "cursor-grab active:cursor-grabbing"
            )}
            onPointerMove={handlePointerMove}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            role="slider"
            aria-label="Color transfer intensity"
            aria-valuenow={Math.round(internalValue)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuetext={`${Math.round(internalValue)}%`}
            aria-disabled={disabled}
            tabIndex={disabled ? -1 : 0}
          >
            <motion.div
              style={{
                scaleX: useTransform(() => {
                  if (sliderRef.current) {
                    const { width } = sliderRef.current.getBoundingClientRect()
                    return 1 + overflow.get() / width
                  }
                  return 1
                }),
                scaleY: useTransform(overflow, [0, MAX_OVERFLOW], [1, 0.8]),
                transformOrigin: useTransform(() => {
                  if (sliderRef.current) {
                    const { left, width } =
                      sliderRef.current.getBoundingClientRect()
                    return clientX.get() < left + width / 2 ? "right" : "left"
                  }
                  return "center"
                }),
              }}
              className="flex flex-grow h-2"
            >
              {/* Track background */}
              <div className="relative h-full flex-grow overflow-hidden rounded-full bg-white/20">
                {/* Filled range */}
                <div
                  className="absolute h-full rounded-full bg-accent transition-[width] duration-75"
                  style={{ width: `${getRangePercentage()}%` }}
                />
              </div>
            </motion.div>
          </div>

          {/* Right icon */}
          <motion.div
            animate={{
              scale: region === "right" ? [1, 1.4, 1] : 1,
              transition: { duration: 0.25 },
            }}
            style={{
              x: useTransform(() =>
                region === "right" ? overflow.get() : 0
              ),
            }}
            className="text-muted-foreground"
          >
            <Plus className="w-6 h-6" />
          </motion.div>
        </div>

        {/* Percentage on the right */}
        <span
          className={cn(
            "text-sm sm:text-base tabular-nums whitespace-nowrap shrink-0 min-w-[4ch] text-right",
            disabled ? "text-muted-foreground/50" : "text-muted-foreground"
          )}
        >
          {Math.round(internalValue)}%
        </span>
      </div>
    </div>
  )
}

/**
 * Decay function for elastic boundary effect
 * Uses sigmoid curve to limit maximum overflow
 */
function decay(value: number, max: number): number {
  if (max === 0) return 0
  const entry = value / max
  const sigmoid = 2 * (1 / (1 + Math.exp(-entry)) - 0.5)
  return sigmoid * max
}
