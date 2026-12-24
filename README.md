# colorgrader

Cinematic colour for photos and videos. Pick a style, make it yours, save. Everything happens on your own device.

**Status:** live at [colorgrader.app](https://colorgrader.app).

![React](https://img.shields.io/badge/React-20232a?logo=react&logoColor=61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646cff?logo=vite&logoColor=white)

Everything runs in the browser, on a small pool of Web Workers. Photos never leave the device.

## How it works

Copying a reference photo's colours directly makes the result depend on what is *in* that photo: a teal sky turns faces teal. colorgrader works like a colourist instead, and carries over only the grade.

```mermaid
flowchart LR
  U[Your photo] --> N[Balance<br/>exposure + white balance]
  R[Reference look] --> M[Measure the grade<br/>tone, split-toning, hue families]
  N --> S[Solve]
  M --> S
  S --> C[Tone curve + colour table]
  C --> V[Live preview] --> E[Full-size export]
```

1. **Balance the photo.** Exposure and colour cast are estimated and partly corrected, so one look behaves the same on a dim gym shot and a bright beach.
2. **Measure the look.** Contrast, black and white levels, the tint of neutral areas from shadows to highlights, saturation, and how each family of colours is rendered.
3. **Respect the mood.** For most looks the reference's brightness is just its scene and is ignored. When most of the frame is in deep shadow, the darkness *is* the look: the room comes down, lights stay lit, and people stay brighter and warmer than what is around them.
4. **Solve and protect.** The two are combined in OKLab into a smooth tone curve and a 33³ colour table. Skin keeps its hue, whites and blacks stay clean, and saturated colours roll off instead of clipping.
5. **Render.** Tone is applied to an edge-aware base layer so texture survives, shadow colour noise is reduced, and the output is dithered to avoid banding.

The engine lives in `src/lib/color`: `analysis.ts` measures, `grade.ts` solves, `render.ts` applies. Looks can also be designed by hand instead of measured from a photo: see `design.ts` and `src/data/styles.ts`.

### Video

A clip gets one grade, averaged from a few of its frames, so the colour cannot flicker. `src/lib/color/gpu.ts` is the renderer rewritten as WebGL2 shaders. It draws every frame of a clip and the live preview of photos, while saved photos use `render.ts`; the two have to stay in step. Decoding and encoding use the device's own hardware through WebCodecs, with [Mediabunny](https://mediabunny.dev) reading and writing the files. Exports are H.264 at up to 1080p, in standard-range BT.709.

## Features

- Six styles, each previewed on your own photo, and a strength for each
- Match a photo: copy the look of any picture and keep it as a style
- Ten adjustments, live as you drag, with undo and redo
- Hold the picture to compare it with the original
- Photos up to 64 megapixels saved at full size; clips saved as 1080p MP4 with their sound
- Built for phones first, with a side panel on wider screens

## Run it locally

```bash
npm install
npm run dev
npm test
```

## Project layout

```
src/
  components/         Landing, StyleBands, shared buttons and sheets
  components/editor/  Stage (picture), StyleTiles, Dial, Slider, SaveSheet
  hooks/              useStyleGrades, useEdits (undo history)
  data/styles.ts      the built-in styles
  lib/color/          analysis, grade, adjust, render, gpu, worker
  lib/video/          reading, grading and writing clips
  lib/media.ts        opening photos and clips
```

## Stack

React · TypeScript · Vite · Web Workers · WebGL2 · WebCodecs · OKLab.
