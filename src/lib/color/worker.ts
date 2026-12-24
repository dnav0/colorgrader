/** Colour worker: solves grades and renders pictures off the main thread. */
import type { Pixels, Profile } from "./analysis"
import { measureLook, solveGrade } from "./grade"
import type { Grade } from "./grade"
import { buildBaseLayer, renderStrip } from "./render"
import type { BaseLayer } from "./render"

export type WorkerRequest =
  | { type: "measure"; reference: Pixels }
  | { type: "solve"; photo: Pixels; look: Profile }
  | { type: "base"; photo: Pixels; grade: Grade }
  | { type: "render"; strip: Pixels; grade: Grade; base: BaseLayer; top: number; fullHeight: number }
  /** A whole small picture in one go */
  | { type: "develop"; photo: Pixels; grade: Grade }

export type WorkerResult = Profile | Grade | BaseLayer | Uint8ClampedArray

export type WorkerResponse =
  | { id: number; result: WorkerResult }
  | { id: number; error: string }

function run(request: WorkerRequest): WorkerResult {
  switch (request.type) {
    case "measure":
      return measureLook(request.reference)
    case "solve":
      return solveGrade(request.photo, request.look)
    case "base":
      return buildBaseLayer(request.photo, request.grade)
    case "render": {
      const { strip, grade, base, top, fullHeight } = request
      return renderStrip(strip, grade, base, 1, top, fullHeight)
    }
    case "develop": {
      const { photo, grade } = request
      return renderStrip(photo, grade, buildBaseLayer(photo, grade))
    }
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
