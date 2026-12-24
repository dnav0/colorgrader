/**
 * Reads and writes clips off the main thread. Decoding, grading and encoding all
 * use the device's own hardware, and the clip never leaves it.
 */
import {
  BlobSource,
  BufferTarget,
  CanvasSink,
  Conversion,
  Input,
  MATROSKA,
  MP4,
  Mp4OutputFormat,
  Output,
  QTFF,
  Quality,
  VideoSample,
  WEBM,
  getFirstEncodableVideoCodec,
} from "mediabunny"
import type { InputVideoTrack } from "mediabunny"
import type { Pixels } from "@/lib/color/analysis"
import { GradeRenderer } from "@/lib/color/gpu"
import type { Grade } from "@/lib/color/grade"

export interface ClipInfo {
  /** Size of the exported clip, upright */
  width: number
  height: number
  /** Seconds */
  duration: number
  /** Recorded in HDR; the export is standard dynamic range */
  isHdr: boolean
}

export interface OpenedClip {
  info: ClipInfo
  /** A few small frames spread over the clip, for working out the grade */
  frames: Pixels[]
}

export type ClipRequest =
  | { type: "open"; file: Blob }
  | { type: "export"; file: Blob; grade: Grade }

export type ClipResponse =
  | { type: "progress"; progress: number }
  | { type: "done"; result: OpenedClip | ArrayBuffer }
  /** `message` is written for the user */
  | { type: "error"; message: string }

/** Message meant for the user, as opposed to an internal failure */
class ClipError extends Error {}

/** Instagram shows video at 1080p, so more would only cost time and space */
const MAX_SHORT_SIDE = 1080
const MAX_LONG_SIDE = 1920
const SAMPLED_FRAMES = 5
const SAMPLE_SIZE = 480
/** The finished clip is held in memory before it is saved */
const MAX_OUTPUT_BYTES = 700e6

const send = (message: ClipResponse, transfer: Transferable[] = []) =>
  self.postMessage(message, { transfer })

async function openTrack(file: Blob): Promise<{ input: Input; track: InputVideoTrack }> {
  const input = new Input({
    source: new BlobSource(file),
    formats: [MP4, QTFF, WEBM, MATROSKA],
  })
  const track = await input.getPrimaryVideoTrack().catch(() => null)
  if (!track) throw new ClipError("This file isn't a video we can read. Try an MP4 or MOV.")
  if (!(await track.canDecode())) {
    throw new ClipError("This browser can't play this video's format. Try the latest Chrome.")
  }
  return { input, track }
}

async function outputSize(track: InputVideoTrack) {
  const width = await track.getDisplayWidth()
  const height = await track.getDisplayHeight()
  const scale = Math.min(
    1,
    MAX_SHORT_SIDE / Math.min(width, height),
    MAX_LONG_SIDE / Math.max(width, height)
  )
  // Encoders need even dimensions, and the renderer packs four pixels at a time
  const fit = (v: number) => Math.max(4, Math.round((v * scale) / 4) * 4)
  return { width: fit(width), height: fit(height) }
}

async function openClip(file: Blob): Promise<OpenedClip> {
  const { input, track } = await openTrack(file)
  const start = await track.getFirstTimestamp()
  const duration = (await track.computeDuration()) - start
  const size = await outputSize(track)

  const scale = SAMPLE_SIZE / Math.max(size.width, size.height)
  const sink = new CanvasSink(track, {
    width: Math.max(1, Math.round(size.width * scale)),
    height: Math.max(1, Math.round(size.height * scale)),
    fit: "fill",
  })
  const times = Array.from(
    { length: SAMPLED_FRAMES },
    (_, i) => start + (duration * (i + 0.5)) / SAMPLED_FRAMES
  )
  const frames: Pixels[] = []
  for await (const wrapped of sink.canvasesAtTimestamps(times)) {
    const context = (wrapped?.canvas as OffscreenCanvas | undefined)?.getContext("2d")
    if (!context) continue
    const { data, width, height } = context.getImageData(
      0,
      0,
      context.canvas.width,
      context.canvas.height
    )
    frames.push({ data: data as Uint8ClampedArray, width, height })
  }
  if (frames.length === 0) throw new ClipError("No picture could be read from this video.")
  const isHdr = await track.hasHighDynamicRange()
  input.dispose()
  return { info: { ...size, duration, isHdr }, frames }
}

async function exportClip(file: Blob, grade: Grade): Promise<ArrayBuffer> {
  const { input, track } = await openTrack(file)
  const { width, height } = await outputSize(track)
  const { averagePacketRate, averageBitrate } = await track.computePacketStats(120)

  // Instagram compresses again, so hand it a clean file. Phones record in HEVC,
  // which needs fewer bits than H.264 for the same quality.
  const shrink = (width * height) / ((await track.getCodedWidth()) * (await track.getCodedHeight()))
  const bitrate = Math.min(
    30e6,
    Math.max(
      4e6,
      width * height * Math.min(60, averagePacketRate) * 0.15,
      averageBitrate * shrink ** 0.75 * 1.4
    )
  )
  const duration = (await track.computeDuration()) - (await track.getFirstTimestamp())
  if ((duration * bitrate) / 8 > MAX_OUTPUT_BYTES) {
    throw new ClipError("This video is too long to grade in one go. Trim it first, then try again.")
  }

  // H.264 is what every editing app accepts
  const codec = await getFirstEncodableVideoCodec(["avc", "hevc", "av1", "vp9"], { width, height })
  if (!codec) throw new ClipError("This browser can't save video. Try the latest Chrome.")

  const renderer = new GradeRenderer(new OffscreenCanvas(width, height))
  renderer.setGrade(grade)

  const target = new BufferTarget()
  const conversion = await Conversion.init({
    input,
    output: new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target }),
    tracks: "primary",
    video: {
      width,
      height,
      fit: "fill",
      codec,
      quality: new Quality({ bitrate }),
      keyFrameInterval: 1,
      // Turn the pixels upright rather than relying on every app to do it
      allowTransformationMetadata: false,
      process: (sample) => {
        const pixels = renderer.renderNV12(
          sample.toCanvasImageSource(),
          sample.displayWidth,
          sample.displayHeight,
          // Grain moves with every frame, as on film
          Math.round(sample.timestamp * 1000)
        )
        return new VideoSample(pixels, {
          format: "NV12",
          codedWidth: width,
          codedHeight: height,
          timestamp: sample.timestamp,
          duration: sample.duration,
          colorSpace: { primaries: "bt709", transfer: "bt709", matrix: "bt709", fullRange: false },
        })
      },
    },
    showWarnings: false,
  })
  if (!conversion.isValid || conversion.discardedTracks.some((d) => d.track.isVideoTrack())) {
    throw new ClipError("This browser can't convert this video. Try the latest Chrome.")
  }
  conversion.onProgress = (progress) => send({ type: "progress", progress })
  await conversion.execute()
  renderer.dispose()
  input.dispose()
  if (!target.buffer) throw new Error("The export produced no file")
  return target.buffer
}

self.onmessage = async (e: MessageEvent<ClipRequest>) => {
  const request = e.data
  try {
    if (request.type === "open") {
      const result = await openClip(request.file)
      send({ type: "done", result }, result.frames.map((f) => f.data.buffer as ArrayBuffer))
    } else {
      const result = await exportClip(request.file, request.grade)
      send({ type: "done", result }, [result])
    }
  } catch (error) {
    console.error("Video processing failed:", error)
    send({
      type: "error",
      message:
        error instanceof ClipError
          ? error.message
          : "Something went wrong with this video. Try a shorter clip, or the latest Chrome.",
    })
  }
}
