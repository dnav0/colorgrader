import { useLayoutEffect, useRef } from "react"

interface PictureProps {
  image: ImageData
  className?: string
}

/** Shows raw pixels */
export function Picture({ image, className }: PictureProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    ref.current?.getContext("2d")?.putImageData(image, 0, 0)
  }, [image])
  return (
    <canvas ref={ref} width={image.width} height={image.height} aria-hidden="true" className={className} />
  )
}
