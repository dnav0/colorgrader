# colorgrader

Match any photo to a look you like, in seconds. Drop in a photo, pick a reference look, and colorgrader transfers the grade — in the browser, with a live intensity slider and one-click export.

**Status:** live at [colorgrader.vercel.app](https://colorgrader.vercel.app).

![React](https://img.shields.io/badge/React-20232a?logo=react&logoColor=61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646cff?logo=vite&logoColor=white)

The colour match runs entirely client-side. Images are processed in a Web Worker so the UI never blocks, and the transfer works in OKLab (a perceptually-uniform colour space) using mean/standard-deviation matching, so grades land naturally instead of clipping.

## How it works

```mermaid
flowchart LR
  U[Upload photo] --> P[Decode to pixels]
  R[Pick reference look] --> T
  P --> T[Colour transfer in OKLab<br/>mean/σ matching · Web Worker]
  T --> I[Intensity blend]
  I --> V[Live preview] --> E[Export]
```

## Features

- Drag-and-drop upload with instant preview
- Curated reference looks (responsive grid, sidebar, and mobile gallery)
- Intensity slider to blend between the original and the full grade
- Web-worker processing, so the UI stays responsive on large images
- One-click export of the graded image

## Run it locally

```bash
npm install
npm run dev
```

## Project layout

```
src/
  components/   DropZone, ImagePreview, LooksGallery, IntensitySlider, ExportPanel
  hooks/        useColorTransfer, useImageUpload
  color/        oklab.ts, stats.ts, transfer.ts, worker.ts
  looks/        reference-looks.ts, presets.ts
```

## Stack

React · TypeScript · Vite · Web Workers · culori · OKLab colour transfer.
