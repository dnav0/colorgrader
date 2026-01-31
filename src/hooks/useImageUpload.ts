import { useState, useCallback, useEffect } from "react"

interface UseImageUploadReturn {
  image: File | null
  imageUrl: string | null
  isLoading: boolean
  error: string | null
  uploadImage: (file: File) => void
  clearImage: () => void
}

const ALLOWED_TYPES = ["image/jpeg", "image/png"]
const MAX_FILE_SIZE = 50 * 1024 * 1024 // 50MB
const MAX_DIMENSION = 4096

function validateFile(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    // Check MIME type
    if (!ALLOWED_TYPES.includes(file.type)) {
      resolve("Please upload a JPG or PNG image")
      return
    }

    // Check file size
    if (file.size > MAX_FILE_SIZE) {
      resolve("Image must be under 50MB")
      return
    }

    // Check dimensions
    const img = new Image()
    const objectUrl = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      if (img.width > MAX_DIMENSION || img.height > MAX_DIMENSION) {
        resolve(`Image dimensions must be ${MAX_DIMENSION}x${MAX_DIMENSION} or smaller`)
      } else {
        resolve(null)
      }
    }

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      resolve("Unable to read image file")
    }

    img.src = objectUrl
  })
}

export function useImageUpload(): UseImageUploadReturn {
  const [image, setImage] = useState<File | null>(null)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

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

    const validationError = await validateFile(file)

    if (validationError) {
      setError(validationError)
      setIsLoading(false)
      return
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
    setIsLoading(false)
  }, [imageUrl])

  return {
    image,
    imageUrl,
    isLoading,
    error,
    uploadImage,
    clearImage,
  }
}
