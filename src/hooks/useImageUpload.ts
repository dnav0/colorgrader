import { useState, useCallback, useEffect } from "react"

interface UseImageUploadReturn {
  image: File | null
  imageUrl: string | null
  isLoading: boolean
  error: string | null
  warning: string | null
  uploadImage: (file: File) => void
  clearImage: () => void
}

const ALLOWED_TYPES = ["image/jpeg", "image/png"]
const MAX_FILE_SIZE = 50 * 1024 * 1024 // 50MB
const MAX_DIMENSION = 4096
const LARGE_IMAGE_THRESHOLD = 3000 // Warn above this dimension

interface ValidationResult {
  error: string | null
  warning: string | null
}

function validateFile(file: File): Promise<ValidationResult> {
  return new Promise((resolve) => {
    // Check MIME type
    if (!ALLOWED_TYPES.includes(file.type)) {
      resolve({ error: "Please upload a JPG or PNG image", warning: null })
      return
    }

    // Check file size
    if (file.size > MAX_FILE_SIZE) {
      resolve({ error: "Image must be under 50MB", warning: null })
      return
    }

    // Check dimensions
    const img = new Image()
    const objectUrl = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      if (img.width > MAX_DIMENSION || img.height > MAX_DIMENSION) {
        resolve({
          error: `Image dimensions must be ${MAX_DIMENSION}x${MAX_DIMENSION} or smaller`,
          warning: null,
        })
      } else if (img.width > LARGE_IMAGE_THRESHOLD || img.height > LARGE_IMAGE_THRESHOLD) {
        // Large image warning
        resolve({
          error: null,
          warning: "Large image detected. Processing may take a moment.",
        })
      } else {
        resolve({ error: null, warning: null })
      }
    }

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      resolve({ error: "Unable to read image file", warning: null })
    }

    img.src = objectUrl
  })
}

export function useImageUpload(): UseImageUploadReturn {
  const [image, setImage] = useState<File | null>(null)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)

  // Clean up object URL on unmount
  useEffect(() => {
    return () => {
      if (imageUrl) {
        URL.revokeObjectURL(imageUrl)
      }
    }
  }, [imageUrl])

  const uploadImage = useCallback(async (file: File) => {
    setIsLoading(true)
    setError(null)
    setWarning(null)

    const validationResult = await validateFile(file)

    if (validationResult.error) {
      setError(validationResult.error)
      setIsLoading(false)
      return
    }

    // Set warning if present (large image)
    if (validationResult.warning) {
      setWarning(validationResult.warning)
    }

    // Revoke previous URL if exists
    if (imageUrl) {
      URL.revokeObjectURL(imageUrl)
    }

    // Create new object URL for instant preview
    const newUrl = URL.createObjectURL(file)
    setImage(file)
    setImageUrl(newUrl)
    setIsLoading(false)
  }, [imageUrl])

  const clearImage = useCallback(() => {
    if (imageUrl) {
      URL.revokeObjectURL(imageUrl)
    }
    setImage(null)
    setImageUrl(null)
    setError(null)
    setWarning(null)
    setIsLoading(false)
  }, [imageUrl])

  return {
    image,
    imageUrl,
    isLoading,
    error,
    warning,
    uploadImage,
    clearImage,
  }
}
