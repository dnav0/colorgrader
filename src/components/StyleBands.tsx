import { useEffect, useState } from "react"
import { STYLES } from "@/data/styles"
import { develop, solveGrade } from "@/lib/color"
import { cn } from "@/lib/utils"
import { Picture } from "./Picture"

const BANDS = [{ id: "original", name: "Original" }, ...STYLES]
/** The open band is this many times as wide as a closed one */
const OPEN = 5.5
const PICTURE_HEIGHT = 1100

async function readSample(src: string) {
  const image = new Image()
  image.src = src
  await image.decode()
  const canvas = document.createElement("canvas")
  canvas.height = PICTURE_HEIGHT
  canvas.width = Math.round((image.naturalWidth * PICTURE_HEIGHT) / image.naturalHeight)
  const context = canvas.getContext("2d")!
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height)
  return { data: data as Uint8ClampedArray, width, height }
}

/**
 * One photo cut into bands, each in a different style. The styles are applied
 * here and now by the same engine the editor uses, not baked into images.
 */
export function StyleBands({ src, className }: { src: string; className?: string }) {
  const [pictures, setPictures] = useState<Record<string, ImageData>>({})
  const [open, setOpen] = useState(1)
  const [isTouring, setIsTouring] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  )

  useEffect(() => {
    let cancelled = false
    readSample(src)
      .then((sample) =>
        Promise.all(
          STYLES.map(async (style) => {
            const picture = await develop(sample, await solveGrade(sample, style.profile))
            if (!cancelled) setPictures((all) => ({ ...all, [style.id]: picture }))
          })
        )
      )
      .catch((error) => console.error("Could not prepare the sample:", error))
    return () => {
      cancelled = true
    }
  }, [src])

  useEffect(() => {
    if (!isTouring) return
    const id = setInterval(() => setOpen((i) => (i + 1) % BANDS.length), 2600)
    return () => clearInterval(id)
  }, [isTouring])

  const total = BANDS.length - 1 + OPEN
  const edge = (i: number) => ((i + (i > open ? OPEN - 1 : 0)) / total) * 100

  return (
    <div className={cn("relative overflow-hidden bg-panel", className)} role="group" aria-label="Styles on one photo">
      <img src={src} alt="A desert road between red rocks" className="absolute inset-0 size-full object-cover" />
      {BANDS.map(({ id, name }, i) => {
        const left = edge(i)
        const right = edge(i + 1)
        const picture = pictures[id]
        return (
          <div key={id}>
            {picture && (
              <div
                className="absolute inset-0 transition-[clip-path] duration-[900ms] ease-out"
                // One pixel of overlap, so rounding cannot open a gap between bands
                style={{ clipPath: `inset(0 calc(${100 - right}% - 1px) 0 ${left}%)` }}
              >
                <Picture image={picture} className="size-full object-cover appear" />
              </div>
            )}
            <button
              type="button"
              aria-label={`Show ${name}`}
              aria-pressed={open === i}
              onClick={() => {
                setIsTouring(false)
                setOpen(i)
              }}
              className={cn(
                "absolute inset-y-0 flex items-end p-4 text-left focus-visible:outline-offset-[-4px]",
                "transition-[left,width] duration-[900ms] ease-out",
                i > 0 && "border-l-2 border-ink"
              )}
              style={{ left: `${left}%`, width: `${right - left}%` }}
            >
              <span
                className={cn(
                  "rounded-full bg-ink/75 px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap",
                  "transition-opacity duration-300",
                  open === i ? "opacity-100 delay-300" : "opacity-0"
                )}
              >
                {name}
              </span>
            </button>
          </div>
        )
      })}
    </div>
  )
}
