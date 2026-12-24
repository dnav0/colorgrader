import { LoaderCircle } from "lucide-react"
import { Logo } from "./Logo"
import { StyleBands } from "./StyleBands"
import { Button } from "./ui"

interface LandingProps {
  isOpening: boolean
  error: string | null
  onChoose: () => void
  onTrySample: () => void
}

export const SAMPLE = "/sample.jpg"

export function Landing({ isOpening, error, onChoose, onTrySample }: LandingProps) {
  return (
    <main className="h-dvh min-h-[560px] wide:min-h-0 flex flex-col wide:grid wide:grid-cols-[minmax(380px,5fr)_7fr]">
      <StyleBands src={SAMPLE} className="flex-1 min-h-0 wide:order-2" />
      <div className="flex flex-col px-6 pt-7 pb-[max(1.5rem,env(safe-area-inset-bottom))] wide:p-[clamp(1.5rem,4vw,3.5rem)] short:p-6 wide:justify-between">
        <div className="absolute top-0 left-0 p-5 wide:static wide:p-0 [filter:drop-shadow(0_1px_8px_rgb(0_0_0/0.5))] wide:[filter:none]">
          <Logo />
        </div>
        <div>
          <h1 className="text-[32px] leading-[1.08] wide:text-[clamp(30px,4.2vw,60px)] wide:leading-[1.04] font-semibold tracking-[-0.022em] text-balance">
            Cinematic colour for your photos and videos
          </h1>
          <p className="mt-3 wide:mt-5 text-[15px] wide:text-lg leading-relaxed text-dim max-w-[38ch]">
            Pick a style, make it yours, save. Your files never leave this device.
          </p>
          <div className="mt-6 wide:mt-9 flex flex-col sm:flex-row sm:flex-wrap gap-3 short:mt-5">
            <Button onClick={onChoose} disabled={isOpening} className="h-14 text-base wide:px-8 short:h-11 short:px-5 short:text-[14px]">
              {isOpening ? (
                <>
                  <LoaderCircle className="size-5 animate-spin" />
                  Opening
                </>
              ) : (
                "Choose a photo or video"
              )}
            </Button>
            <Button tone="quiet" onClick={onTrySample} disabled={isOpening} className="h-14 text-base short:h-11 short:px-5 short:text-[14px]">
              Try this photo
            </Button>
          </div>
          {error && (
            <p role="alert" className="mt-4 text-[15px] text-alert">
              {error}
            </p>
          )}
        </div>
        <p className="hidden lg:block text-sm text-dim">
          Drop a file anywhere, or paste one. Questions?{" "}
          <a href="mailto:contact.colorgrader@gmail.com" className="text-text underline underline-offset-4">
            contact.colorgrader@gmail.com
          </a>
        </p>
      </div>
    </main>
  )
}
