import { useCallback, useEffect, useRef, useState } from "react"
import { Pause, Play, Volume2, VolumeX } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ProcessingIndicator } from "@/components/ui/ProcessingIndicator"
import { GradeRenderer } from "@/lib/video"
import type { ClipGrade } from "@/lib/video"
import { cn } from "@/lib/utils"

/** Longest side of the preview; the export is rendered separately */
const PREVIEW_SIZE = 1280

interface VideoPreviewProps {
  src: string
  name: string
  /** Null until a look has been applied */
  clip: ClipGrade | null
  /** Strength of the grade (0-100) */
  intensity: number
  isProcessing: boolean
  processingKey?: string
  /** Stop playback, for example while exporting */
  paused: boolean
}

const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`

/** Plays a clip with the grade applied live to every frame */
export function VideoPreview({
  src,
  name,
  clip,
  intensity,
  isProcessing,
  processingKey,
  paused,
}: VideoPreviewProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rendererRef = useRef<GradeRenderer | null>(null)
  const strengthRef = useRef(1)
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  const [duration, setDuration] = useState(0)
  const [time, setTime] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(true)
  const [showOriginal, setShowOriginal] = useState(false)
  // Phones drop the graphics context of apps in the background
  const [contextId, setContextId] = useState(0)

  const draw = useCallback(() => {
    const video = videoRef.current
    if (!video || !rendererRef.current || video.readyState < 2) return
    rendererRef.current.render(video, video.videoWidth, video.videoHeight, strengthRef.current)
  }, [])

  useEffect(() => {
    strengthRef.current = showOriginal ? 0 : intensity / 100
    draw()
  }, [intensity, showOriginal, draw])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!clip || !size || !canvas) return
    try {
      rendererRef.current ??= new GradeRenderer(canvas)
      rendererRef.current.setGrade(clip)
      draw()
    } catch (error) {
      console.error("Video preview failed:", error)
    }
  }, [clip, size, contextId, draw])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const onLost = (e: Event) => {
      e.preventDefault()
      rendererRef.current = null
    }
    const onRestored = () => setContextId((id) => id + 1)
    canvas.addEventListener("webglcontextlost", onLost)
    canvas.addEventListener("webglcontextrestored", onRestored)
    return () => {
      canvas.removeEventListener("webglcontextlost", onLost)
      canvas.removeEventListener("webglcontextrestored", onRestored)
      rendererRef.current?.dispose()
      rendererRef.current = null
    }
  }, [])

  // Redraw for each frame the video shows while it plays
  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    let handle = 0
    const onFrame = () => {
      draw()
      handle = video.requestVideoFrameCallback(onFrame)
    }
    handle = video.requestVideoFrameCallback(onFrame)
    return () => video.cancelVideoFrameCallback(handle)
  }, [src, draw])

  useEffect(() => {
    if (paused) videoRef.current?.pause()
  }, [paused])

  const readMetadata = useCallback((video: HTMLVideoElement) => {
    const { videoWidth, videoHeight, duration: length } = video
    const scale = Math.min(1, PREVIEW_SIZE / Math.max(videoWidth, videoHeight))
    setSize({
      width: Math.max(1, Math.round(videoWidth * scale)),
      height: Math.max(1, Math.round(videoHeight * scale)),
    })
    setDuration(Number.isFinite(length) ? length : 0)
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
    if (!video || paused) return
    if (video.paused) void video.play().catch(() => {})
    else video.pause()
  }

  const handleSeek = (value: number) => {
    if (videoRef.current) videoRef.current.currentTime = value
    setTime(value)
  }

  return (
    <div className="w-full flex flex-col items-center gap-3">
      <div className="relative w-full sm:w-fit rounded-xl overflow-hidden bg-black/40 shadow-sm animate-scale-in">
        <video
          ref={attachVideo}
          src={src}
          playsInline
          loop
          muted={isMuted}
          preload="auto"
          onClick={togglePlay}
          onLoadedMetadata={(e) => readMetadata(e.currentTarget)}
          onLoadedData={draw}
          onSeeked={draw}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          className="block w-full sm:w-auto sm:max-w-full sm:max-h-[62vh]"
        />
        <canvas
          ref={canvasRef}
          width={size?.width ?? 1}
          height={size?.height ?? 1}
          aria-label={`Graded preview of ${name}`}
          className={cn(
            "absolute inset-0 w-full h-full pointer-events-none",
            !clip && "opacity-0"
          )}
        />
        {clip && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowOriginal((v) => !v)}
            aria-pressed={showOriginal}
            className={cn(
              "absolute top-3 right-3 z-10 shadow-lg",
              showOriginal
                ? "bg-accent text-accent-foreground hover:bg-accent/90"
                : "bg-white/90 hover:bg-white text-gray-900"
            )}
          >
            {showOriginal ? "Show Graded" : "Show Original"}
          </Button>
        )}
        <ProcessingIndicator isVisible={isProcessing} processingKey={processingKey} />
      </div>

      <div className="w-full max-w-md flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={togglePlay}
          disabled={paused}
          aria-label={isPlaying ? "Pause" : "Play"}
        >
          {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
        </Button>
        <input
          type="range"
          min={0}
          max={duration || 1}
          step={0.01}
          value={Math.min(time, duration || 1)}
          onChange={(e) => handleSeek(Number(e.target.value))}
          disabled={paused}
          aria-label="Position in video"
          className="flex-1 min-w-0 h-1.5 accent-accent cursor-pointer"
        />
        <span className="text-xs tabular-nums text-muted-foreground whitespace-nowrap">
          {formatTime(time)} / {formatTime(duration)}
        </span>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setIsMuted((v) => !v)}
          aria-label={isMuted ? "Turn sound on" : "Turn sound off"}
        >
          {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </Button>
      </div>
    </div>
  )
}
