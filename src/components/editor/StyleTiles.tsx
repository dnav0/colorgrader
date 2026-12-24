import { ImagePlus, LoaderCircle } from "lucide-react"
import type { ReactNode } from "react"
import { useEffect, useRef } from "react"
import { Picture } from "@/components/Picture"
import type { Style } from "@/data/styles"
import type { StyleResult } from "@/hooks/useStyleGrades"
import { cn } from "@/lib/utils"

interface StyleTilesProps {
  styles: Style[]
  results: Record<string, StyleResult>
  original: ImageData | null
  selectedId: string | null
  /** Style whose grade is still being worked out */
  busyId: string | null
  onSelect: (id: string | null) => void
  onMatch: () => void
  isMatching: boolean
  hasMatched: boolean
  layout: "strip" | "grid"
}

interface TileProps {
  name: string
  isSelected?: boolean
  isBusy?: boolean
  onClick: () => void
  role?: "radio"
  children: ReactNode
}

function Tile({ name, isSelected = false, isBusy = false, onClick, role, children }: TileProps) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (isSelected) ref.current?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" })
  }, [isSelected])
  return (
    <button
      ref={ref}
      type="button"
      role={role}
      aria-checked={role ? isSelected : undefined}
      onClick={onClick}
      className="group shrink-0 w-[70px] wide:w-auto text-center focus-visible:outline-none"
    >
      <span
        className={cn(
          "relative block aspect-[4/5] rounded-[10px] overflow-hidden bg-raised",
          "ring-2 ring-offset-2 ring-offset-ink wide:ring-offset-panel transition-[box-shadow] duration-150",
          isSelected ? "ring-text" : "ring-transparent",
          "group-focus-visible:ring-dim"
        )}
      >
        {children}
        {isBusy && (
          <span className="absolute inset-0 grid place-items-center bg-ink/50">
            <LoaderCircle className="size-5 animate-spin" />
          </span>
        )}
      </span>
      <span
        className={cn(
          "mt-2 block text-[12px] leading-4 whitespace-nowrap transition-colors",
          isSelected ? "text-text font-semibold" : "text-dim"
        )}
      >
        {name}
      </span>
    </button>
  )
}

export function StyleTiles({
  styles,
  results,
  original,
  selectedId,
  busyId,
  onSelect,
  onMatch,
  isMatching,
  hasMatched,
  layout,
}: StyleTilesProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Style"
      className={
        layout === "strip"
          ? "flex gap-3 overflow-x-auto no-scrollbar px-5 pt-1 pb-1 scroll-px-5"
          : "grid grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-4"
      }
    >
      <Tile name="Original" role="radio" isSelected={selectedId === null} onClick={() => onSelect(null)}>
        {original && <Picture image={original} className="size-full object-cover appear" />}
      </Tile>
      {styles.map(({ id, name }) => {
        const thumb = results[id]?.thumb
        return (
          <Tile
            key={id}
            name={name}
            role="radio"
            isSelected={selectedId === id}
            isBusy={busyId === id}
            onClick={() => onSelect(id)}
          >
            {thumb && <Picture image={thumb} className="size-full object-cover appear" />}
          </Tile>
        )
      })}
      <Tile name={hasMatched ? "Match new" : "Match photo"} isBusy={isMatching} onClick={onMatch}>
        <span className="absolute inset-0 grid place-items-center rounded-[10px] border border-dashed border-dim/60 text-dim group-hover:text-text transition-colors">
          <ImagePlus className="size-6" strokeWidth={1.6} />
        </span>
      </Tile>
    </div>
  )
}
