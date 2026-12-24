/** Colour grading on a small pool of workers. */
import type { Pixels, Profile } from "./analysis"
import type { Grade } from "./grade"
import type { BaseLayer } from "./render"
import type { WorkerRequest, WorkerResponse, WorkerResult } from "./worker"

export type { Pixels, Profile } from "./analysis"
export type { Grade } from "./grade"

interface Job {
  resolve: (value: WorkerResult) => void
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

function post<T extends WorkerResult>(
  request: WorkerRequest,
  transfer: Transferable[] = [],
  lane = nextLane++ % POOL_SIZE
): Promise<T> {
  return new Promise<WorkerResult>((resolve, reject) => {
    const id = nextId++
    const worker = getWorker(lane)
    jobs.set(id, { resolve, reject, worker })
    worker.postMessage({ id, request }, transfer)
  }) as Promise<T>
}

export const toPixels = ({ data, width, height }: ImageData): Pixels => ({
  data: data as Uint8ClampedArray,
  width,
  height,
})

/** Measure the grade carried by a reference picture. */
export const measureLook = (reference: Pixels) =>
  post<Profile>({ type: "measure", reference })

/** Work out how to give `photo` the character of `look`. */
export const solveGrade = (photo: Pixels, look: Profile) =>
  post<Grade>({ type: "solve", photo, look })

/** Render a small picture. */
export async function develop(photo: Pixels, grade: Grade): Promise<ImageData> {
  const data = await post<Uint8ClampedArray<ArrayBuffer>>({ type: "develop", photo, grade })
  return new ImageData(data, photo.width, photo.height)
}

/**
 * Grade everything on `source` at full size. `sample` is a small copy of the same
 * picture, enough to work out its large-scale light.
 */
export async function renderFullSize(
  source: HTMLCanvasElement,
  sample: Pixels,
  grade: Grade
): Promise<HTMLCanvasElement> {
  const base = await post<BaseLayer>({ type: "base", photo: sample, grade })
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
      const pixels = await post<Uint8ClampedArray<ArrayBuffer>>(
        { type: "render", strip, grade, base, top, fullHeight: height },
        [strip.data.buffer as ArrayBuffer],
        lane
      )
      output.putImageData(new ImageData(pixels, width, stripHeight), 0, top)
    }
  }
  await Promise.all(Array.from({ length: POOL_SIZE }, (_, lane) => runLane(lane)))
  return canvas
}
