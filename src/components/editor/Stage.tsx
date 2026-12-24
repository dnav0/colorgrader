import { useCallback, useEffect, useRef, useState } from "react"
import { Pause, Play, Volume2, VolumeX } from "lucide-react"
import { IconButton } from "@/components/ui"
import { develop } from "@/lib/color"
import type { Grade } from "@/lib/color"
import { GradeRenderer, isGpuGradingSupported } from "@/lib/color/gpu"
import type { Media } from "@/lib/media"
import { cn } from "@/lib/utils"

/** What to show: a grade, or the untouched original */
export interface View {
  grade: Grade
  isOriginal: boolean
}

interface StageProps {
  media: Media
  /** Null while a style is being worked out; the last view stays up */
  view: View | null
  /** Show the original for comparison */
  isComparing: boolean
  onCompare: (comparing: boolean) => void
  /** Stop playback, for example while saving */
  isPaused: boolean
}

/** Longest side at which clips are previewed; they are saved separately */
const CLIP_PREVIEW_SIZE = 1280
/** A press longer than this compares; a shorter one plays or pauses */
const HOLD_MS = 160

const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`

/** The picture itself, graded live on the graphics chip. */
export function Stage({ media, view, isComparing, onCompare, isPaused }: StageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const rendererRef = useRef<GradeRenderer | null>(null)
  const latest = useRef({ view: null as View | null, isComparing: false, isBusy: false, isStale: false })
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [hasGpu] = useState(isGpuGradingSupported)
  const [clip, setClip] = useState<{ width: number; height: number; duration: number } | null>(null)
  const [time, setTime] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(true)
  // Phones drop the graphics context of apps in the background
  const [contextId, setContextId] = useState(0)

  const isVideo = media.kind === "video"
  const size = isVideo ? clip : media.preview

  const draw = useCallback(
    (isNewPicture: boolean) => {
      const state = latest.current
      const { preview, samples } = media
      if (!state.view) return
      const strength = state.view.isOriginal || state.isComparing ? 0 : 1

      const renderer = rendererRef.current
      if (renderer) {
        const video = videoRef.current
        if (video) {
          if (video.readyState < 2) return
          const seed = Math.round(video.currentTime * 1000)
          renderer.render(video, video.videoWidth, video.videoHeight, strength, seed)
        } else if (preview) {
          renderer.render(isNewPicture ? preview : null, preview.width, preview.height, strength)
        }
        return
      }

      // Without a usable graphics chip: photos only, smaller, one at a time
      const context = !hasGpu && preview ? canvasRef.current?.getContext("2d") : null
      if (!context || !preview) return
      if (strength === 0) {
        context.drawImage(preview, 0, 0)
        return
      }
      state.isStale = true
      if (state.isBusy) return
      state.isBusy = true
      const catchUp = async () => {
        while (state.isStale && state.view) {
          state.isStale = false
          const bitmap = await createImageBitmap(await develop(samples[0], state.view.grade))
          context.drawImage(bitmap, 0, 0, preview.width, preview.height)
        }
      }
      void catchUp().finally(() => {
        state.isBusy = false
      })
    },
    [media, hasGpu]
  )

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !size || !hasGpu) return
    const onLost = (e: Event) => {
      e.preventDefault()
      rendererRef.current = null
    }
    const onRestored = () => setContextId((id) => id + 1)
    canvas.addEventListener("webglcontextlost", onLost)
    canvas.addEventListener("webglcontextrestored", onRestored)
    try {
      rendererRef.current = new GradeRenderer(canvas)
      if (latest.current.view) {
        rendererRef.current.setGrade(latest.current.view.grade)
        draw(true)
      }
    } catch (error) {
      console.error("Live preview failed:", error)
    }
    return () => {
      canvas.removeEventListener("webglcontextlost", onLost)
      canvas.removeEventListener("webglcontextrestored", onRestored)
      rendererRef.current = null
    }
  }, [size, hasGpu, contextId, draw])

  useEffect(() => {
    if (!view) return
    const isFirst = latest.current.view === null
    latest.current.view = view
    rendererRef.current?.setGrade(view.grade)
    draw(isFirst)
  }, [view, draw])

  useEffect(() => {
    latest.current.isComparing = isComparing
    draw(false)
  }, [isComparing, draw])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    let handle = 0
    const onFrame = () => {
      draw(true)
      handle = video.requestVideoFrameCallback(onFrame)
    }
    handle = video.requestVideoFrameCallback(onFrame)
    return () => video.cancelVideoFrameCallback(handle)
  }, [draw])

  useEffect(() => {
    if (isPaused) videoRef.current?.pause()
  }, [isPaused])

  const readMetadata = useCallback((video: HTMLVideoElement) => {
    const { videoWidth, videoHeight, duration } = video
    const scale = Math.min(1, CLIP_PREVIEW_SIZE / Math.max(videoWidth, videoHeight))
    setClip({
      width: Math.max(1, Math.round(videoWidth * scale)),
      height: Math.max(1, Math.round(videoHeight * scale)),
      duration: Number.isFinite(duration) ? duration : 0,
    })
  }, [])

  // The clip can finish loading before React has shown this screen, in which
  // case its load event has already gone by
  const attachVideo = useCallback(
    (video: HTMLVideoElement | null) => {
      videoRef.current = video
      if (video && video.readyState >= 1) readMetadata(video)
    },
    [readMetadata]
  )

  const togglePlay = () => {
    const video = videoRef.current
    if (!video || isPaused) return
    if (video.paused) void video.play().catch(() => {})
    else video.pause()
  }

  const release = (wasTap: boolean) => {
    if (holdTimer.current) {
      clearTimeout(holdTimer.current)
      holdTimer.current = null
      if (wasTap && isVideo) togglePlay()
    } else if (isComparing) {
      onCompare(false)
    }
  }

  const fill = "absolute inset-0 size-full object-contain"
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div
        className="relative flex-1 min-h-0 select-none touch-pinch-zoom lg:m-8"
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          holdTimer.current = setTimeout(() => {
            holdTimer.current = null
            onCompare(true)
          }, HOLD_MS)
        }}
        onPointerUp={() => release(true)}
        onPointerLeave={() => release(false)}
        onPointerCancel={() => release(false)}
      >
        {isVideo && (
          <video
            ref={attachVideo}
            src={media.url}
            playsInline
            loop
            muted={isMuted}
            preload="auto"
            onLoadedMetadata={(e) => readMetadata(e.currentTarget)}
            onLoadedData={() => draw(true)}
            onSeeked={() => draw(true)}
            onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            className={fill}
          />
        )}
        <canvas
          ref={canvasRef}
          width={size?.width ?? 1}
          height={size?.height ?? 1}
          role="img"
          aria-label={isComparing ? "Original" : "Your picture with the current edits"}
          className={cn(fill, !size && "opacity-0")}
        />
        {isVideo && !isPlaying && clip && (
          <span className="absolute inset-0 grid place-items-center pointer-events-none">
            <span className="size-16 grid place-items-center rounded-full bg-ink/60">
              <Play className="size-7 translate-x-0.5" fill="currentColor" />
            </span>
          </span>
        )}
        {isComparing && (
          <span className="absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-ink/75 px-3 py-1.5 text-[13px] font-semibold pointer-events-none">
            Original
          </span>
        )}
      </div>

      {isVideo && clip && (
        <div className="flex items-center gap-1 px-3 wide:px-8 wide:pb-5">
          <IconButton label={isPlaying ? "Pause" : "Play"} onClick={togglePlay} disabled={isPaused}>
            {isPlaying ? <Pause fill="currentColor" strokeWidth={0} /> : <Play fill="currentColor" strokeWidth={0} />}
          </IconButton>
          <input
            type="range"
            aria-label="Position in the clip"
            className="slider"
            min={0}
            max={clip.duration || 1}
            step={0.01}
            value={Math.min(time, clip.duration || 1)}
            disabled={isPaused}
            onChange={(e) => {
              const next = Number(e.target.value)
              if (videoRef.current) videoRef.current.currentTime = next
              setTime(next)
            }}
            style={
              {
                "--from": "0%",
                "--to": `calc(var(--r) + (100% - 2 * var(--r)) * ${clip.duration ? time / clip.duration : 0})`,
              } as React.CSSProperties
            }
          />
          <span className="w-[84px] text-right text-[13px] tabular-nums text-dim whitespace-nowrap">
            {formatTime(time)} / {formatTime(clip.duration)}
          </span>
          <IconButton label={isMuted ? "Turn sound on" : "Turn sound off"} onClick={() => setIsMuted((v) => !v)}>
            {isMuted ? <VolumeX /> : <Volume2 />}
          </IconButton>
        </div>
      )}
    </div>
  )
}
