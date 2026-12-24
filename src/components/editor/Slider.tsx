import type { CSSProperties } from "react"

interface SliderProps {
  label: string
  value: number
  min: number
  /** Where the line fills from, and where a double click returns to */
  rest: number
  onChange: (value: number) => void
  onSettle: () => void
  disabled?: boolean
}

/** Position along the track, allowing for the handle's own width */
const along = (fraction: number) => `calc(var(--r) + (100% - 2 * var(--r)) * ${fraction})`

export function Slider({ label, value, min, rest, onChange, onSettle, disabled }: SliderProps) {
  const at = (v: number) => (v - min) / (100 - min)
  const [from, to] =
    min < 0
      ? [along(Math.min(at(value), at(0))), along(Math.max(at(value), at(0)))]
      : ["0%", along(at(value))]
  return (
    <input
      type="range"
      className="slider disabled:opacity-40"
      aria-label={label}
      min={min}
      max={100}
      value={value}
      disabled={disabled}
      onChange={(e) => {
        const next = Number(e.target.value)
        onChange(min < 0 && Math.abs(next) < 3 ? 0 : next)
      }}
      onPointerUp={onSettle}
      onKeyUp={onSettle}
      onDoubleClick={() => {
        onChange(rest)
        onSettle()
      }}
      style={{ "--from": from, "--to": to } as CSSProperties}
    />
  )
}
