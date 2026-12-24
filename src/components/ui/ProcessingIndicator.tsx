import { useState, useEffect } from "react"
import { motion, AnimatePresence, useReducedMotion } from "framer-motion"
import { cn } from "@/lib/utils"

interface ProcessingIndicatorProps {
  isVisible: boolean
  className?: string
  /** Key that changes when a new processing cycle starts (for animation reset) */
  processingKey?: string
}

const PROCESSING_STEPS = [
  "Analyzing colors...",
  "Matching tones...",
  "Polishing...",
] as const

/**
 * Premium loading indicator for color processing
 *
 * Features:
 * - Coral-amber gradient ring spinner
 * - Animated step text showing processing stages
 * - Reduced motion support
 * - Spring-based entrance/exit animations
 */
export function ProcessingIndicator({ isVisible, className, processingKey }: ProcessingIndicatorProps) {
  const prefersReducedMotion = useReducedMotion()
  const [stepIndex, setStepIndex] = useState(0)

  // Reset step index and cycle through steps when processing starts or restarts
  useEffect(() => {
    if (!isVisible) {
      return
    }

    // Reset to first step when processingKey changes (new processing cycle)
    setStepIndex(0)

    const interval = setInterval(() => {
      setStepIndex((prev) => Math.min(prev + 1, PROCESSING_STEPS.length - 1))
    }, 1200) // Advance every 1.2 seconds

    return () => clearInterval(interval)
  }, [isVisible, processingKey])

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0 }}
          // Most grades finish before the delay, so the photo doesn't flash
          animate={{ opacity: 1, transition: { delay: 0.35, duration: 0.2, ease: "easeOut" } }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className={cn(
            "absolute inset-0 flex items-center justify-center pointer-events-none z-10",
            className
          )}
        >
          {/* Backdrop */}
          <div className="absolute inset-0 bg-background/60 backdrop-blur-[2px]" />

          {/* Centered content */}
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            className="relative flex flex-col items-center gap-3 z-10"
          >
            {/* Ring container */}
            <div className="relative w-12 h-12">
              {/* Glow effect */}
              <div
                className="absolute inset-0 rounded-full blur-md opacity-40"
                style={{ background: "var(--accent)" }}
              />

              {prefersReducedMotion ? (
                /* Reduced motion: static ring with opacity pulse */
                <div className="absolute inset-0 flex items-center justify-center">
                  <div
                    className="w-10 h-10 rounded-full border-[3px] animate-color-pulse"
                    style={{ borderColor: "var(--accent)", borderRightColor: "transparent" }}
                  />
                  <div
                    className="absolute w-2 h-2 rounded-full"
                    style={{ background: "var(--accent)" }}
                  />
                </div>
              ) : (
                /* Full animation: rotating gradient ring */
                <>
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1.2, ease: "linear", repeat: Infinity }}
                    className="absolute inset-0"
                  >
                    <svg viewBox="0 0 48 48" className="w-full h-full" style={{ transform: "rotate(-90deg)" }}>
                      <defs>
                        <linearGradient id="colorSweepGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="oklch(0.72 0.14 45)" stopOpacity="1" />
                          <stop offset="60%" stopColor="oklch(0.75 0.12 65)" stopOpacity="0.4" />
                          <stop offset="100%" stopColor="oklch(0.72 0.14 45)" stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      {/* Background ring */}
                      <circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" strokeWidth="3" className="text-muted/20" />
                      {/* Gradient arc */}
                      <circle cx="24" cy="24" r="20" fill="none" stroke="url(#colorSweepGradient)" strokeWidth="3" strokeLinecap="round" strokeDasharray="94 126" />
                    </svg>
                  </motion.div>

                  {/* Center dot pulse */}
                  <motion.div
                    animate={{ scale: [1, 1.3, 1], opacity: [0.5, 1, 0.5] }}
                    transition={{ duration: 1.5, ease: "easeInOut", repeat: Infinity }}
                    className="absolute inset-0 flex items-center justify-center"
                  >
                    <div className="w-2 h-2 rounded-full" style={{ background: "var(--accent)" }} />
                  </motion.div>
                </>
              )}
            </div>

            {/* Animated step text */}
            <AnimatePresence mode="wait">
              <motion.span
                key={stepIndex}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="text-sm text-muted-foreground font-medium tracking-wide"
              >
                {PROCESSING_STEPS[stepIndex]}
              </motion.span>
            </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
