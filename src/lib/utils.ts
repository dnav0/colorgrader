import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Looks of a button, for links that should match */
export const buttonClass = (tone: "primary" | "quiet" = "primary") =>
  cn(
    "inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap",
    "h-12 px-6 text-[15px] transition-[background-color,opacity,transform] duration-150",
    "active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100",
    tone === "primary" ? "bg-text text-ink hover:bg-white" : "bg-raised text-text hover:bg-line"
  )
