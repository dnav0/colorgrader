import { useEffect, useMemo, useRef, useState } from "react"
import { Redo2, SquareSplitHorizontal, Undo2, X } from "lucide-react"
import { Button, IconButton } from "@/components/ui"
import { STYLES } from "@/data/styles"
import { useEdits } from "@/hooks/useEdits"
import { useStyleGrades } from "@/hooks/useStyleGrades"
import { IDENTITY, NO_ADJUSTMENTS, applyEdits, isUntouched } from "@/lib/color/adjust"
import type { Adjustments } from "@/lib/color/adjust"
import { loadMatchedStyle, matchPhoto } from "@/lib/matched-style"
import type { Media } from "@/lib/media"
import { cn } from "@/lib/utils"
import { Dial } from "./Dial"
import { SaveSheet } from "./SaveSheet"
import type { SavedFile } from "./SaveSheet"
import { Slider } from "./Slider"
import { Stage } from "./Stage"
import { StyleTiles } from "./StyleTiles"
import { TOOLS } from "./tools"

interface EditorProps {
  media: Media
  onClose: () => void
  /** Tells the app whether closing would lose work */
  onUnsavedChange: (unsaved: boolean) => void
}

type Panel = "styles" | "adjust"

const LAST_STYLE = "colorgrader.last-style"

function readLastStyle(): string | null {
  try {
    return localStorage.getItem(LAST_STYLE)
  } catch {
    return null
  }
}

const toEngine = (a: Adjustments) =>
  Object.fromEntries(Object.entries(a).map(([k, v]) => [k, v / 100])) as unknown as Adjustments

export function Editor({ media, onClose, onUnsavedChange }: EditorProps) {
  const [matched, setMatched] = useState(loadMatchedStyle)
  const styles = useMemo(() => (matched ? [...STYLES, matched] : STYLES), [matched])
  const [initialStyle] = useState(() => {
    const last = readLastStyle()
    return styles.some((s) => s.id === last) ? last : null
  })
  const {
    edits,
    strength,
    canUndo,
    canRedo,
    undo,
    redo,
    settle,
    chooseStyle,
    setStrength,
    setAdjustment,
    resetAdjustments,
  } = useEdits(initialStyle)
  const { styleId, adjustments } = edits
  const { results, original } = useStyleGrades(media, styles, styleId)

  const [panel, setPanel] = useState<Panel>("styles")
  const [toolId, setToolId] = useState<keyof Adjustments>("light")
  const [isComparing, setIsComparing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [saved, setSaved] = useState<SavedFile | null>(null)
  const [isMatching, setIsMatching] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const matchInput = useRef<HTMLInputElement>(null)

  const styleGrade = styleId ? results[styleId]?.grade : undefined
  const isReady = styleId === null || styleGrade !== undefined
  const view = useMemo(() => {
    if (!isReady) return null
    const engine = toEngine(adjustments)
    return {
      grade: applyEdits(styleGrade ?? null, strength / 100, engine),
      isOriginal: (!styleGrade || strength === 0) && isUntouched(engine),
    }
  }, [isReady, styleGrade, strength, adjustments])
  const grade = view?.grade ?? IDENTITY

  const isEdited = canUndo && saved?.grade !== grade
  useEffect(() => onUnsavedChange(isEdited), [isEdited, onUnsavedChange])
  useEffect(() => {
    if (saved) return () => URL.revokeObjectURL(saved.url)
  }, [saved])
  useEffect(() => {
    try {
      if (styleId) localStorage.setItem(LAST_STYLE, styleId)
      else localStorage.removeItem(LAST_STYLE)
    } catch {
      // Private browsing: start from the original next time
    }
  }, [styleId])
  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => setNotice(null), 4000)
    return () => clearTimeout(id)
  }, [notice])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [undo, redo])

  const handleMatch = async (file: File) => {
    setIsMatching(true)
    try {
      const style = await matchPhoto(file)
      setMatched(style)
      chooseStyle(style.id)
    } catch (error) {
      console.error("Matching failed:", error)
      setNotice("That photo couldn't be read. Try a JPG or PNG.")
    } finally {
      setIsMatching(false)
    }
  }

  const tool = TOOLS.find((t) => t.id === toolId)!
  const styleName = styles.find((s) => s.id === styleId)?.name
  const hasAdjustments = Object.values(adjustments).some((v) => v !== 0)
  const signed = (value: number, min: number) => (min < 0 && value > 0 ? `+${value}` : `${value}`)

  const tiles = (layout: "strip" | "grid") => (
    <StyleTiles
      layout={layout}
      styles={styles}
      results={results}
      original={original}
      selectedId={styleId}
      busyId={isReady ? null : styleId}
      onSelect={chooseStyle}
      onMatch={() => matchInput.current?.click()}
      isMatching={isMatching}
      hasMatched={matched !== null}
    />
  )
  const strengthRow = (
    <div className={cn("flex items-center gap-4 transition-opacity", !styleId && "opacity-0 pointer-events-none")}>
      <span className="text-[15px] font-medium">Strength</span>
      <Slider
        label={`Strength of ${styleName ?? "style"}`}
        value={strength}
        min={0}
        rest={100}
        onChange={setStrength}
        onSettle={settle}
        disabled={!styleId}
      />
      <span className="w-9 text-right text-[15px] tabular-nums text-dim">{strength}</span>
    </div>
  )

  return (
    <div className="h-dvh flex flex-col overflow-hidden">
      <header className="shrink-0 h-14 px-2 wide:px-4 flex items-center gap-1 pt-[env(safe-area-inset-top)] box-content">
        <IconButton label="Close" onClick={onClose}>
          <X />
        </IconButton>
        <div className="flex-1 flex items-center justify-center gap-1">
          <IconButton label="Undo" onClick={undo} disabled={!canUndo}>
            <Undo2 />
          </IconButton>
          <IconButton label="Redo" onClick={redo} disabled={!canRedo}>
            <Redo2 />
          </IconButton>
          <IconButton
            label="Show original"
            aria-pressed={isComparing}
            onClick={() => setIsComparing((v) => !v)}
            disabled={view?.isOriginal}
          >
            <SquareSplitHorizontal />
          </IconButton>
        </div>
        <Button onClick={() => setIsSaving(true)} disabled={!isReady} className="h-10 px-5 mr-2">
          Save
        </Button>
      </header>

      <div className="flex-1 min-h-0 flex flex-col wide:grid wide:grid-cols-[1fr_minmax(300px,26%)]">
        <Stage
          media={media}
          view={view}
          isComparing={isComparing}
          onCompare={setIsComparing}
          isPaused={isSaving}
        />

        {/* Phone: one thing at a time, within reach of a thumb */}
        <section className="wide:hidden shrink-0 pt-2 pb-[env(safe-area-inset-bottom)]" aria-label="Editing">
          <div className="h-[174px]">
            {panel === "styles" ? (
              <>
                <div className="px-5 h-12 flex flex-col justify-center">{strengthRow}</div>
                {tiles("strip")}
              </>
            ) : (
              <>
                <div className="relative px-5 h-[94px]">
                  <div className="h-8 grid grid-cols-[1fr_auto_1fr] items-center text-[15px]">
                    <span className="font-medium">{tool.label}</span>
                    <span
                      className={cn(
                        "tabular-nums font-semibold",
                        adjustments[tool.id] === 0 ? "text-dim" : "text-mark"
                      )}
                    >
                      {signed(adjustments[tool.id], tool.min)}
                    </span>
                    {hasAdjustments && (
                      <button
                        type="button"
                        onClick={resetAdjustments}
                        className="justify-self-end h-8 pl-4 text-dim hover:text-text"
                      >
                        Reset all
                      </button>
                    )}
                  </div>
                  <Dial
                    key={tool.id}
                    label={tool.label}
                    value={adjustments[tool.id]}
                    min={tool.min}
                    onChange={(value) => setAdjustment(tool.id, value)}
                    onSettle={settle}
                  />
                </div>
                <div className="flex gap-1 overflow-x-auto no-scrollbar px-3" role="tablist" aria-label="Adjustment">
                  {TOOLS.map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={toolId === id}
                      onClick={(e) => {
                        setToolId(id)
                        e.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" })
                      }}
                      className={cn(
                        "relative shrink-0 w-[74px] h-[72px] flex flex-col items-center justify-center gap-1.5 rounded-xl transition-colors",
                        toolId === id ? "text-text bg-raised" : "text-dim"
                      )}
                    >
                      <Icon className="size-[22px]" strokeWidth={1.7} />
                      <span className="text-[12px] leading-4">{label}</span>
                      {adjustments[id] !== 0 && (
                        <span className="absolute top-2 right-3.5 size-1.5 rounded-full bg-mark">
                          <span className="sr-only">Changed</span>
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="mt-1 h-14 grid grid-cols-2 px-5" role="tablist" aria-label="Editing">
            {(["styles", "adjust"] as const).map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={panel === id}
                onClick={() => setPanel(id)}
                className={cn(
                  "text-base font-semibold transition-colors",
                  panel === id ? "text-text" : "text-dim/80"
                )}
              >
                {id === "styles" ? "Styles" : "Adjust"}
              </button>
            ))}
          </div>
        </section>

        {/* Desktop: everything in view */}
        <aside className="hidden wide:flex flex-col bg-panel overflow-y-auto [--slider-ground:var(--color-panel)]" aria-label="Editing">
          <div className="px-5 pt-5 pb-3 lg:px-6">
            <h2 className="mb-4 text-[15px] font-semibold">Styles</h2>
            {tiles("grid")}
            <div className="mt-3">{strengthRow}</div>
          </div>
          <div className="px-5 py-4 lg:px-6 border-t border-line">
            <div className="mb-1.5 flex items-center justify-between h-6">
              <h2 className="text-[15px] font-semibold">Adjust</h2>
              {hasAdjustments && (
                <button type="button" onClick={resetAdjustments} className="text-[14px] text-dim hover:text-text">
                  Reset all
                </button>
              )}
            </div>
            {TOOLS.map(({ id, label, min }) => (
              <div key={id} className="grid grid-cols-[84px_1fr_36px] items-center gap-2">
                <span className="text-[14px] text-dim">{label}</span>
                <Slider
                  label={label}
                  value={adjustments[id]}
                  min={min}
                  rest={NO_ADJUSTMENTS[id]}
                  onChange={(value) => setAdjustment(id, value)}
                  onSettle={settle}
                />
                <span
                  className={cn(
                    "text-right text-[14px] tabular-nums",
                    adjustments[id] === 0 ? "text-dim" : "text-mark"
                  )}
                >
                  {signed(adjustments[id], min)}
                </span>
              </div>
            ))}
          </div>
        </aside>
      </div>

      <input
        ref={matchInput}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label="Photo to match"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ""
          if (file) void handleMatch(file)
        }}
      />
      {notice && (
        <p role="status" className="fixed top-20 left-1/2 -translate-x-1/2 z-10 rounded-full bg-raised px-5 py-3 text-[15px] whitespace-nowrap appear">
          {notice}
        </p>
      )}
      {isSaving && (
        <SaveSheet
          media={media}
          grade={grade}
          saved={saved}
          onSaved={setSaved}
          onClose={() => setIsSaving(false)}
        />
      )}
    </div>
  )
}
