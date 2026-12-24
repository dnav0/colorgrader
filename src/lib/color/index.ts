/**
 * Colour grading on a small pool of workers.
 *
 * A grade is solved once from a preview-sized photo, then rendered at any
 * resolution, so the exported file always matches what was on screen.
 */
import type { Pixels, Profile } from "./analysis"
import type { SolvedGrade, WorkerRequest, WorkerResponse } from "./worker"

export { designLook } from "./design"
export type { Profile } from "./analysis"
export type { SolvedGrade } from "./worker"

type Result = Profile | SolvedGrade | Uint8ClampedArray

interface Job {
  resolve: (value: Result) => void
  reject: (error: Error) => void
  worker: Worker
}

const POOL_SIZE = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1))
/** Rows are sent in strips of about this many pixels to keep memory bounded */
const STRIP_PIXELS = 1_000_000

const pool: Worker[] = []
const jobs = new Map<number, Job>()
let nextId = 0
let nextLane = 0

function getWorker(index: number): Worker {
  if (!pool[index]) {
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" })
    worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const job = jobs.get(e.data.id)
      if (!job) return
      jobs.delete(e.data.id)
      if ("error" in e.data) job.reject(new Error(e.data.error))
      else job.resolve(e.data.result)
    }
    worker.onerror = (e) => {
      // The worker is unusable: fail what it was doing and start a fresh one
      worker.terminate()
      delete pool[index]
      for (const [id, job] of jobs) {
        if (job.worker !== worker) continue
        jobs.delete(id)
        job.reject(new Error(e.message || "Colour worker failed"))
      }
    }
    pool[index] = worker
  }
  return pool[index]
}

function post(index: number, request: WorkerRequest, transfer: Transferable[] = []) {
  return new Promise<Result>((resolve, reject) => {
    const id = nextId++
    const worker = getWorker(index)
    jobs.set(id, { resolve, reject, worker })
    worker.postMessage({ id, request }, transfer)
  })
}

const toPixels = ({ data, width, height }: ImageData): Pixels => ({
  data: data as Uint8ClampedArray,
  width,
  height,
})

/** Start the workers ahead of time so the first grade isn't kept waiting. */
export function warmUp(): void {
  for (let i = 0; i < POOL_SIZE; i++) getWorker(i)
}

/** Measure the grade carried by a reference image. */
export function measureLook(reference: ImageData): Promise<Profile> {
  return post(0, { type: "measure", reference: toPixels(reference) }) as Promise<Profile>
}

/** Work out how to give `photo` the character of `look`. */
export function solveGrade(photo: ImageData, look: Profile): Promise<SolvedGrade> {
  return post(nextLane++ % POOL_SIZE, { type: "solve", photo: toPixels(photo), look }) as Promise<SolvedGrade>
}

/**
 * Grade everything on `source` and return it as a new canvas.
 * `intensity` runs from 0 (original) to 1 (full grade).
 */
export async function renderGrade(
  source: HTMLCanvasElement,
  solved: SolvedGrade,
  intensity: number
): Promise<HTMLCanvasElement> {
  const { width, height } = source
  const input = source.getContext("2d")
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const output = canvas.getContext("2d")
  if (!input || !output) throw new Error("Could not get canvas context")

  const rows = Math.max(1, Math.min(Math.ceil(height / POOL_SIZE), Math.ceil(STRIP_PIXELS / width)))
  let next = 0
  const runLane = async (lane: number) => {
    while (next < height) {
      const top = next
      const stripHeight = Math.min(rows, height - top)
      next += stripHeight
      const strip = toPixels(input.getImageData(0, top, width, stripHeight))
      const pixels = (await post(
        lane,
        { type: "render", strip, solved, intensity, top, fullHeight: height },
        [strip.data.buffer as ArrayBuffer]
      )) as Uint8ClampedArray<ArrayBuffer>
      output.putImageData(new ImageData(pixels, width, stripHeight), 0, top)
    }
  }
  await Promise.all(Array.from({ length: POOL_SIZE }, (_, lane) => runLane(lane)))
  return canvas
}
