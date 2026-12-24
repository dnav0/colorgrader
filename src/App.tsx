import { useCallback, useEffect, useRef, useState } from "react"
import { Editor } from "@/components/editor/Editor"
import { Landing, SAMPLE } from "@/components/Landing"
import { Button, Sheet } from "@/components/ui"
import { MediaError, openMedia } from "@/lib/media"
import type { Media } from "@/lib/media"

export default function App() {
  const [media, setMedia] = useState<Media | null>(null)
  const [isOpening, setIsOpening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isConfirming, setIsConfirming] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const hasUnsaved = useRef(false)
  const isEditing = media !== null

  const open = useCallback(async (load: () => Promise<File>) => {
    setIsOpening(true)
    setError(null)
    try {
      const next = await openMedia(await load())
      setMedia((previous) => {
        // The phone's back button should return to the start, not leave the site
        if (previous) URL.revokeObjectURL(previous.url)
        else history.pushState({ isEditing: true }, "")
        return next
      })
    } catch (e) {
      if (!(e instanceof MediaError)) console.error("Could not open the file:", e)
      setError(e instanceof Error && e.message ? e.message : "That file couldn't be opened.")
    } finally {
      setIsOpening(false)
    }
  }, [])

  const close = useCallback(() => {
    hasUnsaved.current = false
    setIsConfirming(false)
    setMedia((current) => {
      if (current) URL.revokeObjectURL(current.url)
      return null
    })
  }, [])

  useEffect(() => {
    if (!isEditing) return
    const onBack = () => {
      if (hasUnsaved.current) {
        history.pushState({ isEditing: true }, "")
        setIsConfirming(true)
      } else {
        close()
      }
    }
    window.addEventListener("popstate", onBack)
    return () => window.removeEventListener("popstate", onBack)
  }, [isEditing, close])

  useEffect(() => {
    const take = (files: FileList | undefined, e: Event) => {
      const file = files?.[0]
      if (!file || isEditing) return
      e.preventDefault()
      void open(async () => file)
    }
    const onDragOver = (e: DragEvent) => e.preventDefault()
    const onDrop = (e: DragEvent) => {
      e.preventDefault()
      take(e.dataTransfer?.files, e)
    }
    const onPaste = (e: ClipboardEvent) => take(e.clipboardData?.files, e)
    window.addEventListener("dragover", onDragOver)
    window.addEventListener("drop", onDrop)
    window.addEventListener("paste", onPaste)
    return () => {
      window.removeEventListener("dragover", onDragOver)
      window.removeEventListener("drop", onDrop)
      window.removeEventListener("paste", onPaste)
    }
  }, [isEditing, open])

  const handleUnsaved = useCallback((unsaved: boolean) => {
    hasUnsaved.current = unsaved
  }, [])

  return (
    <>
      {media ? (
        <Editor
          key={media.id}
          media={media}
          onClose={() => history.back()}
          onUnsavedChange={handleUnsaved}
        />
      ) : (
        <Landing
          isOpening={isOpening}
          error={error}
          onChoose={() => input.current?.click()}
          onTrySample={() =>
            void open(async () => {
              const blob = await (await fetch(SAMPLE)).blob()
              return new File([blob], "desert-road.jpg", { type: "image/jpeg" })
            })
          }
        />
      )}
      <input
        ref={input}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        aria-label="Photo or video"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ""
          if (file) void open(async () => file)
        }}
      />
      {isConfirming && (
        <Sheet title="Leave without saving?" onClose={() => setIsConfirming(false)}>
          <p className="mt-1.5 text-[15px] text-dim">Your edits to this {media?.kind} will be lost.</p>
          <div className="mt-6 flex flex-col gap-3">
            <Button onClick={() => setIsConfirming(false)}>Keep editing</Button>
            <Button
              tone="quiet"
              onClick={() => {
                hasUnsaved.current = false
                history.back()
              }}
            >
              Leave
            </Button>
          </div>
        </Sheet>
      )}
    </>
  )
}
