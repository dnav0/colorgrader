import { useState, useCallback, useEffect, useRef } from "react"
import { processImageInWorker } from "@/lib/color"
import type { ReferenceLook } from "@/data/reference-looks"
import { loadReferenceImageData } from "@/data/reference-looks"

interface UseColorTransferReturn {
  /** Currently selected reference look */
  selectedLook: ReferenceLook | null
  /** Intensity of color transfer (0-100) */
  intensity: number
  /** Object URL of processed image */
  processedImageUrl: string | null
  /** Whether processing is in progress */
  isProcessing: boolean
  /** Counter that increments each time processing starts (for animation reset) */
  processingKey: number
  /** Select a reference look */
  selectLook: (look: ReferenceLook) => void
  /** Update intensity value */
  setIntensity: (value: number) => void
  /** Reset to initial state */
  reset: () => void
  /** Get the processed canvas for export (null if no processed image) */
  getProcessedCanvas: () => HTMLCanvasElement | null
}

// Cache for loaded reference ImageData to avoid reloading
const referenceImageCache = new Map<string, ImageData>()

/**
 * Hook for managing SOT color transfer state and processing
 *
 * Orchestrates the color matching flow:
 * 1. User selects a reference look
 * 2. Reference image is loaded (cached after first load)
 * 3. Source image is processed with SOT color transfer
 * 4. Intensity slider allows real-time adjustment
 *
 * Features:
 * - Sliced Optimal Transport for S-tier color matching
 * - Web Worker processing for non-blocking UI
 * - Reference image caching for instant re-selection
 * - Debounced intensity changes to avoid excessive processing
 * - Automatic cleanup of object URLs
 * - Previous result shown while new one processes (no flicker)
 */
export function useColorTransfer(
  sourceImageUrl: string | null
): UseColorTransferReturn {
  const [selectedLook, setSelectedLook] = useState<ReferenceLook | null>(null)
  const [intensity, setIntensityState] = useState(75)
  const [processedImageUrl, setProcessedImageUrl] = useState<string | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [processingKey, setProcessingKey] = useState(0)

  // Refs for cleanup and debouncing
  const processedUrlRef = useRef<string | null>(null)
  const processedCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const processingAbortRef = useRef<boolean>(false)

  // Cleanup object URL when component unmounts or URL changes
  const cleanupProcessedUrl = useCallback(() => {
    if (processedUrlRef.current) {
      URL.revokeObjectURL(processedUrlRef.current)
      processedUrlRef.current = null
    }
  }, [])

  /**
   * Load reference image data (with caching)
   */
  const getRefImageData = useCallback(
    async (look: ReferenceLook): Promise<ImageData> => {
      // Check cache first
      const cached = referenceImageCache.get(look.id)
      if (cached) {
        return cached
      }

      // Load and cache
      const imageData = await loadReferenceImageData(look)
      referenceImageCache.set(look.id, imageData)
      return imageData
    },
    []
  )

  /**
   * Process image with current look and intensity using SOT
   */
  const processImage = useCallback(
    async (look: ReferenceLook, intensityValue: number) => {
      if (!sourceImageUrl) return

      setIsProcessing(true)
      setProcessingKey((k) => k + 1) // Increment to signal new processing cycle
      processingAbortRef.current = false

      try {
        // Load source image into canvas to get ImageData
        const img = new Image()
        img.crossOrigin = "anonymous"

        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve()
          img.onerror = () => reject(new Error("Failed to load image"))
          img.src = sourceImageUrl
        })

        // Check if processing was aborted while loading
        if (processingAbortRef.current) return

        // Create canvas and get source image data
        const canvas = document.createElement("canvas")
        canvas.width = img.naturalWidth
        canvas.height = img.naturalHeight
        const ctx = canvas.getContext("2d")

        if (!ctx) {
          throw new Error("Could not get canvas context")
        }

        ctx.drawImage(img, 0, 0)
        const sourceImageData = ctx.getImageData(0, 0, canvas.width, canvas.height)

        // Check if processing was aborted
        if (processingAbortRef.current) return

        // Load reference image data (from cache or thumbnail)
        const refImageData = await getRefImageData(look)

        // Check if processing was aborted
        if (processingAbortRef.current) return

        // Process with SOT in Web Worker (intensity converted to 0-1 range)
        const processedData = await processImageInWorker(
          sourceImageData,
          refImageData,
          intensityValue / 100
        )

        // Check if processing was aborted
        if (processingAbortRef.current) return

        // Put processed data back on canvas
        ctx.putImageData(processedData, 0, 0)

        // Store canvas reference for export
        processedCanvasRef.current = canvas

        // Convert to blob and create object URL
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob((b) => {
            if (b) resolve(b)
            else reject(new Error("Failed to create blob"))
          }, "image/png")
        })

        // Check if processing was aborted
        if (processingAbortRef.current) return

        // Cleanup previous URL before setting new one
        cleanupProcessedUrl()

        const url = URL.createObjectURL(blob)
        processedUrlRef.current = url
        setProcessedImageUrl(url)
      } catch (error) {
        console.error("SOT color transfer failed:", error)
      } finally {
        if (!processingAbortRef.current) {
          setIsProcessing(false)
        }
      }
    },
    [sourceImageUrl, cleanupProcessedUrl, getRefImageData]
  )

  // Select a reference look
  const selectLook = useCallback(
    (look: ReferenceLook) => {
      setSelectedLook(look)
      processImage(look, intensity)
    },
    [intensity, processImage]
  )

  // Update intensity with debouncing
  const setIntensity = useCallback(
    (value: number) => {
      setIntensityState(value)

      // Clear existing timer
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current)
      }

      // Debounce processing to avoid excessive work during drag
      if (selectedLook) {
        debounceTimerRef.current = setTimeout(() => {
          processImage(selectedLook, value)
        }, 200)
      }
    },
    [selectedLook, processImage]
  )

  // Reset to initial state
  const reset = useCallback(() => {
    // Abort any in-progress processing
    processingAbortRef.current = true
    setIsProcessing(false)

    // Clear debounce timer
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
    }

    // Cleanup processed URL
    cleanupProcessedUrl()

    // Clear canvas ref
    processedCanvasRef.current = null

    // Reset state
    setSelectedLook(null)
    setIntensityState(75)
    setProcessedImageUrl(null)
  }, [cleanupProcessedUrl])

  // Get the processed canvas for export
  const getProcessedCanvas = useCallback(() => {
    return processedCanvasRef.current
  }, [])

  // Reset when source image changes
  useEffect(() => {
    if (!sourceImageUrl) {
      reset()
    }
  }, [sourceImageUrl, reset])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupProcessedUrl()
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current)
      }
    }
  }, [cleanupProcessedUrl])

  return {
    selectedLook,
    intensity,
    processedImageUrl,
    isProcessing,
    processingKey,
    selectLook,
    setIntensity,
    reset,
    getProcessedCanvas,
  }
}
