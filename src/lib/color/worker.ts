/**
 * Colour worker: solves grades and renders image strips off the main thread.
 */
import { measureLook, solveGrade } from "./grade"
import { buildBaseLayer, renderStrip } from "./render"
import type { Pixels, Profile } from "./analysis"
import type { Grade } from "./grade"
import type { BaseLayer } from "./render"

/** Everything needed to render a photo at any size */
export interface SolvedGrade {
  grade: Grade
  base: BaseLayer
}

export type WorkerRequest =
  | { type: "measure"; reference: Pixels }
  | { type: "solve"; photo: Pixels; look: Profile }
  | {
      type: "render"
      strip: Pixels
      solved: SolvedGrade
      intensity: number
      top: number
      fullHeight: number
    }

export type WorkerResponse =
  | { id: number; result: Profile | SolvedGrade | Uint8ClampedArray }
  | { id: number; error: string }

function run(request: WorkerRequest): Profile | SolvedGrade | Uint8ClampedArray {
  switch (request.type) {
    case "measure":
      return measureLook(request.reference)
    case "solve": {
      const grade = solveGrade(request.photo, request.look)
      return { grade, base: buildBaseLayer(request.photo, grade) }
    }
    case "render":
      return renderStrip(
        request.strip,
        request.solved.grade,
        request.solved.base,
        request.intensity,
        request.top,
        request.fullHeight
      )
  }
}

self.onmessage = (e: MessageEvent<{ id: number; request: WorkerRequest }>) => {
  const { id, request } = e.data
  try {
    const result = run(request)
    const transfer = result instanceof Uint8ClampedArray ? [result.buffer as ArrayBuffer] : []
    self.postMessage({ id, result } satisfies WorkerResponse, { transfer })
  } catch (error) {
    self.postMessage({ id, error: String(error) } satisfies WorkerResponse)
  }
}
