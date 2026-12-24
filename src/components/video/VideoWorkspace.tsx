import { useState } from "react"
import { IntensitySlider } from "@/components/controls/IntensitySlider"
import type { ReferenceLook } from "@/data/reference-looks"
import { useVideoGrade } from "@/hooks/useVideoGrade"
import { VideoExport } from "./VideoExport"
import { VideoPreview } from "./VideoPreview"

interface VideoWorkspaceProps {
  file: File
  url: string
  look: ReferenceLook | null
  intensity: number
  onIntensityChange: (value: number) => void
}

/** Everything for grading one clip. Loaded only when a video is opened. */
export default function VideoWorkspace({
  file,
  url,
  look,
  intensity,
  onIntensityChange,
}: VideoWorkspaceProps) {
  const { info, clip, isProcessing, error } = useVideoGrade(file, look)
  const [isExporting, setIsExporting] = useState(false)

  return (
    <div className="w-full flex flex-col items-center gap-6" aria-busy={isProcessing}>
      <VideoPreview
        src={url}
        name={file.name}
        clip={clip}
        intensity={intensity}
        isProcessing={isProcessing}
        processingKey={look?.id}
        paused={isExporting}
      />
      {error && (
        <p role="alert" className="text-sm text-destructive text-center">
          {error}
        </p>
      )}
      <IntensitySlider
        value={intensity}
        onChange={onIntensityChange}
        disabled={!look || isExporting}
      />
      <VideoExport
        file={file}
        info={info}
        clip={isProcessing ? null : clip}
        intensity={intensity}
        gradeKey={`${look?.id}:${intensity}`}
        isExporting={isExporting}
        onExportingChange={setIsExporting}
      />
    </div>
  )
}
