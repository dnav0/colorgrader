import { useEffect, useRef } from "react"
import type { ButtonHTMLAttributes, ReactNode } from "react"
import { buttonClass, cn } from "@/lib/utils"

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: "primary" | "quiet"
}

export function Button({ tone, className, ...props }: ButtonProps) {
  return <button type="button" className={cn(buttonClass(tone), className)} {...props} />
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
}

export function IconButton({ label, className, ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "size-11 shrink-0 grid place-items-center rounded-full text-text transition-colors",
        "hover:bg-raised active:bg-raised disabled:opacity-30 disabled:hover:bg-transparent",
        "aria-pressed:bg-raised [&_svg]:size-[22px]",
        className
      )}
      {...props}
    />
  )
}

interface SheetProps {
  title: string
  onClose: () => void
  children: ReactNode
}

/** A dialog that sits by the thumb on phones and in the middle on desktop */
export function Sheet({ title, onClose, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      className="sheet w-full sm:w-[400px] bg-transparent text-text"
    >
      <div className="bg-panel rounded-t-3xl sm:rounded-3xl px-6 pt-7 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <h2 className="text-xl font-semibold tracking-[-0.01em]">{title}</h2>
        {children}
      </div>
    </dialog>
  )
}
