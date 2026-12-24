import { useEffect, useRef, useState } from "react"
import { Download, Film, Share2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CancelledError, exportClip } from "@/lib/video"
import type { ClipGrade, ClipInfo, Task } from "@/lib/video"

interface VideoExportProps {
  file: File
  info: ClipInfo | null
  clip: ClipGrade | null
  intensity: number
  /** Changes whenever the result would differ, so an old export isn't offered */
  gradeKey: string
  isExporting: boolean
  onExportingChange: (exporting: boolean) => void
}

interface Finished {
  gradeKey: string
  file: File
  url: string
}

/** Exports the graded clip, then offers to save it or pass it to another app */
export function VideoExport({
  file,
  info,
  clip,
  intensity,
  gradeKey,
  isExporting,
  onExportingChange,
}: VideoExportProps) {
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [finished, setFinished] = useState<Finished | null>(null)
  const taskRef = useRef<Task<Blob> | null>(null)

  useEffect(() => () => taskRef.current?.cancel(), [])
  useEffect(() => {
    if (finished) return () => URL.revokeObjectURL(finished.url)
  }, [finished])

  const handleExport = async () => {
    if (!clip) return
    onExportingChange(true)
    setProgress(0)
    setError(null)
    setFinished(null)
    // A phone that goes to sleep would stall the export
    const wakeLock = await navigator.wakeLock?.request("screen").catch(() => null)
    try {
      taskRef.current = exportClip(file, clip, intensity / 100, setProgress)
      const blob = await taskRef.current.done
      const name = `${file.name.replace(/\.[^.]+$/, "")}-graded.mp4`
      const result = new File([blob], name, { type: "video/mp4" })
      setFinished({ gradeKey, file: result, url: URL.createObjectURL(result) })
    } catch (e) {
      if (!(e instanceof CancelledError)) setError((e as Error).message)
    } finally {
      taskRef.current = null
      void wakeLock?.release()
      onExportingChange(false)
    }
  }

  const handleShare = async () => {
    if (!finished) return
    try {
      await navigator.share({ files: [finished.file] })
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError("Sharing failed. Save the video instead.")
    }
  }

  const ready = finished?.gradeKey === gradeKey ? finished : null
  const canShare = ready !== null && !!navigator.canShare?.({ files: [ready.file] })

  return (
    <div className="w-full max-w-md flex flex-col items-center gap-3">
      {isExporting ? (
        <>
          <div
            role="progressbar"
            aria-label="Export progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            className="w-full h-2 rounded-full bg-white/20 overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-200"
              style={{ width: `${progress * 100}%` }}
            />
          </div>
          <div className="w-full flex items-center justify-between text-sm text-muted-foreground">
            <span className="tabular-nums">
              Exporting {Math.round(progress * 100)}%. Keep this page open.
            </span>
            <Button variant="ghost" size="sm" onClick={() => taskRef.current?.cancel()}>
              Cancel
            </Button>
          </div>
        </>
      ) : ready ? (
        <div className="w-full flex gap-2">
          {canShare && (
            <Button size="lg" onClick={handleShare} className="flex-1 gap-2 bg-accent hover:bg-accent/90 text-accent-foreground">
              <Share2 className="w-4 h-4" />
              Share
            </Button>
          )}
          <Button asChild size="lg" variant={canShare ? "secondary" : "default"} className="flex-1 gap-2">
            <a href={ready.url} download={ready.file.name}>
              <Download className="w-4 h-4" />
              Save video
            </a>
          </Button>
        </div>
      ) : (
        <Button
          size="lg"
          onClick={handleExport}
          disabled={!clip || !info}
          className="w-full gap-2 bg-accent hover:bg-accent/90 text-accent-foreground"
        >
          <Film className="w-4 h-4" />
          Export video
        </Button>
      )}
      {error ? (
        <p role="alert" className="text-sm text-destructive text-center">
          {error}
        </p>
      ) : (
        info && (
          <p className="text-xs text-muted-foreground text-center">
            {ready
              ? canShare
                ? "Share it straight to Edits or Instagram, or save it to your phone."
                : `${(ready.file.size / 1e6).toFixed(1)} MB, sound included.`
              : `MP4, ${info.width}×${info.height}, with its original sound.`}
            {info.isHdr && !ready && " Recorded in HDR; the export is standard range."}
          </p>
        )
      )}
    </div>
  )
}
