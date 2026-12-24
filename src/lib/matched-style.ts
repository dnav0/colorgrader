/** The style the user copied from a photo of their own, kept on this device. */
import { measureLook } from "@/lib/color"
import { readReference } from "@/lib/media"
import type { Style } from "@/data/styles"

const KEY = "colorgrader.matched-style"

/** Styles hold typed arrays, which JSON turns into plain objects */
const encode = (_: string, value: unknown) =>
  value instanceof Float32Array ? { floats: Array.from(value) } : value
const decode = (_: string, value: unknown) =>
  value && typeof value === "object" && "floats" in value
    ? Float32Array.from(value.floats as number[])
    : value

export function loadMatchedStyle(): Style | null {
  try {
    const saved = localStorage.getItem(KEY)
    return saved ? (JSON.parse(saved, decode) as Style) : null
  } catch {
    return null
  }
}

/** Measure the look of `file` and remember it. */
export async function matchPhoto(file: File): Promise<Style> {
  const profile = await measureLook(await readReference(file))
  const style: Style = { id: `matched-${Date.now()}`, name: "Matched", profile }
  try {
    localStorage.setItem(KEY, JSON.stringify(style, encode))
  } catch {
    // Private browsing: the style still works until the page is closed
  }
  return style
}
