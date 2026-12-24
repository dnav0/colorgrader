/**
 * Video grading. A clip gets one grade, worked out from a few of its frames, so
 * the colour cannot flicker. Preview and export share the same renderer.
 */
import { solveGrade } from "@/lib/color"
import type { Grade, Pixels, Profile } from "@/lib/color"
import { averageGrades } from "@/lib/color/grade"
import type { ClipRequest, ClipResponse, OpenedClip } from "./worker"

export type { ClipInfo, OpenedClip } from "./worker"

export interface Task<T> {
  done: Promise<T>
  /** Stop the work; `done` rejects with a CancelledError */
  cancel: () => void
}

export class CancelledError extends Error {}

/** Each job gets its own worker, so ending one frees everything it held */
function run<T>(request: ClipRequest, onProgress?: (progress: number) => void): Task<T> {
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" })
  let cancel = () => {}
  const done = new Promise<T>((resolve, reject) => {
    cancel = () => reject(new CancelledError("Cancelled"))
    worker.onmessage = (e: MessageEvent<ClipResponse>) => {
      if (e.data.type === "progress") onProgress?.(e.data.progress)
      else if (e.data.type === "error") reject(new Error(e.data.message))
      else resolve(e.data.result as T)
    }
    worker.onerror = () => reject(new Error("Video isn't supported in this browser."))
    worker.postMessage(request)
  }).finally(() => worker.terminate())
  return { done, cancel }
}

export function openClip(file: Blob): Task<OpenedClip> {
  return run({ type: "open", file })
}

/** Work out the one grade that gives a clip the character of `look`. */
export async function solveClip(frames: Pixels[], look: Profile): Promise<Grade> {
  return averageGrades(await Promise.all(frames.map((frame) => solveGrade(frame, look))))
}

/** Grade a whole clip and return it as an MP4 with its original sound. */
export function exportClip(
  file: Blob,
  grade: Grade,
  onProgress: (progress: number) => void
): Task<Blob> {
  const { done, cancel } = run<ArrayBuffer>({ type: "export", file, grade }, onProgress)
  return { done: done.then((buffer) => new Blob([buffer], { type: "video/mp4" })), cancel }
}
