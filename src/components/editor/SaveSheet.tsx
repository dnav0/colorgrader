import { useEffect, useRef, useState } from "react"
import { Download, Share } from "lucide-react"
import { Button, Sheet } from "@/components/ui"
import { renderFullSize } from "@/lib/color"
import type { Grade } from "@/lib/color"
import { drawFullSize } from "@/lib/media"
import type { Media } from "@/lib/media"
import { buttonClass, cn } from "@/lib/utils"

export interface SavedFile {
  grade: Grade
  file: File
  url: string
}

interface SaveSheetProps {
  media: Media
  grade: Grade
  /** The result of an earlier save, reused if nothing has changed since */
  saved: SavedFile | null
  onSaved: (saved: SavedFile) => void
  onClose: () => void
}

const JPEG_QUALITY = 0.95

async function savePhoto(media: Media, grade: Grade): Promise<Blob> {
  const canvas = await renderFullSize(await drawFullSize(media), media.samples[0], grade)
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The photo couldn't be saved."))),
      "image/jpeg",
      JPEG_QUALITY
    )
  )
}

/** Renders the finished file, then hands it over. */
export function SaveSheet({ media, grade, saved, onSaved, onClose }: SaveSheetProps) {
  const ready = saved?.grade === grade ? saved : null
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const onSavedRef = useRef(onSaved)
  useEffect(() => {
    onSavedRef.current = onSaved
  }, [onSaved])

  const isReady = ready !== null
  useEffect(() => {
    if (isReady) return
    let isCancelled = false
    let cancel = () => {}
    let wakeLock: WakeLockSentinel | null | undefined
    const run = async () => {
      // A phone that goes to sleep would stall a long export
      wakeLock = await navigator.wakeLock?.request("screen").catch(() => null)
      let blob: Blob
      if (media.kind === "photo") {
        blob = await savePhoto(media, grade)
      } else {
        const { exportClip } = await import("@/lib/video")
        if (isCancelled) return
        const task = exportClip(media.file, grade, setProgress)
        cancel = task.cancel
        blob = await task.done
      }
      if (isCancelled) return
      const extension = media.kind === "photo" ? "jpg" : "mp4"
      const name = `${media.file.name.replace(/\.[^.]+$/, "")}-graded.${extension}`
      const file = new File([blob], name, { type: blob.type })
      onSavedRef.current({ grade, file, url: URL.createObjectURL(file) })
    }
    run()
      .catch((e: Error) => {
        if (isCancelled) return
        console.error("Saving failed:", e)
        setError(e.message || "Something went wrong. Please try again.")
      })
      .finally(() => void wakeLock?.release())
    return () => {
      isCancelled = true
      cancel()
    }
  }, [media, grade, isReady])

  const noun = media.kind
  const canShare = ready !== null && !!navigator.canShare?.({ files: [ready.file] })
  const share = async () => {
    if (!ready) return
    try {
      await navigator.share({ files: [ready.file] })
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError("Sharing didn't work. Save it instead.")
    }
  }

  return (
    <Sheet title={error ? `Couldn't save the ${noun}` : ready ? `Your ${noun} is ready` : `Saving your ${noun}`} onClose={onClose}>
      {ready ? (
        <>
          <p className="mt-1.5 text-[15px] text-dim tabular-nums">
            {media.width} × {media.height}, {(ready.file.size / 1e6).toFixed(1)} MB
          </p>
          <div className="mt-6 flex flex-col gap-3">
            {canShare && (
              <Button onClick={share}>
                <Share className="size-[18px]" />
                Share
              </Button>
            )}
            <a href={ready.url} download={ready.file.name} className={buttonClass(canShare ? "quiet" : "primary")}>
              <Download className="size-[18px]" />
              Save to this device
            </a>
          </div>
          {error && <p role="alert" className="mt-4 text-[15px] text-alert">{error}</p>}
        </>
      ) : error ? (
        <>
          <p role="alert" className="mt-1.5 text-[15px] text-dim">{error}</p>
          <Button tone="quiet" onClick={onClose} className="mt-6 w-full">
            Close
          </Button>
        </>
      ) : (
        <>
          <p className="mt-1.5 text-[15px] text-dim">
            {media.kind === "video"
              ? `Keep this page open.${media.isHdr ? " Filmed in HDR; saved in standard range." : ""}`
              : "Full size, straight from the original."}
          </p>
          <div
            role="progressbar"
            aria-label="Progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress === null ? undefined : Math.round(progress * 100)}
            className="mt-6 h-1 rounded-full bg-line overflow-hidden"
          >
            <div
              className={cn("h-full rounded-full bg-text", progress === null ? "w-1/3 indeterminate" : "transition-[width]")}
              style={progress === null ? undefined : { width: `${progress * 100}%` }}
            />
          </div>
          <div className="mt-6 flex items-center justify-between">
            <span className="text-[15px] tabular-nums text-dim">
              {progress === null ? "" : `${Math.round(progress * 100)}%`}
            </span>
            <Button tone="quiet" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </>
      )}
    </Sheet>
  )
}
