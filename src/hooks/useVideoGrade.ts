import { useEffect, useState } from "react"
import { warmUp } from "@/lib/color"
import { getLookProfile } from "@/lib/look-profile"
import { CancelledError, isGpuGradingSupported, openClip, solveClip } from "@/lib/video"
import type { ClipGrade, OpenedClip } from "@/lib/video"
import type { ReferenceLook } from "@/data/reference-looks"

/** Opens a clip and keeps its grade in step with the selected look. */
export function useVideoGrade(file: File, look: ReferenceLook | null) {
  const [opened, setOpened] = useState<OpenedClip | null>(null)
  const [graded, setGraded] = useState<{ lookId: string; clip: ClipGrade } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    warmUp()
    if (!isGpuGradingSupported()) {
      const id = setTimeout(() =>
        setError("This browser can't grade video. Try the latest Chrome.")
      )
      return () => clearTimeout(id)
    }
    const task = openClip(file)
    task.done.then(setOpened).catch((e: Error) => {
      if (!(e instanceof CancelledError)) setError(e.message)
    })
    return task.cancel
  }, [file])

  useEffect(() => {
    if (!opened || !look) return
    let cancelled = false
    getLookProfile(look)
      .then((profile) => solveClip(opened, profile))
      .then((clip) => {
        if (!cancelled) setGraded({ lookId: look.id, clip })
      })
      .catch((e) => {
        if (cancelled) return
        console.error("Grading the clip failed:", e)
        setError("This look couldn't be applied. Please try another one.")
      })
    return () => {
      cancelled = true
    }
  }, [opened, look])

  return {
    info: opened?.info ?? null,
    /** Grade for the preview; the previous look stays up while a new one loads */
    clip: graded?.clip ?? null,
    isProcessing: !error && look !== null && graded?.lookId !== look.id,
    error,
  }
}
