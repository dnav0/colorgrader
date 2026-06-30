# Color Grader

**Match any photo to a look you love, in seconds.** Drop in a photo, pick a reference look, and Color Grader transfers the grade — entirely in the browser, with a live intensity slider and one-click export.

[![Live](https://img.shields.io/badge/live-colorgrader.vercel.app-000000?logo=vercel&logoColor=white)](https://colorgrader.vercel.app)
![React](https://img.shields.io/badge/React-20232a?logo=react&logoColor=61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646cff?logo=vite&logoColor=white)

Built to fill the gap left by match.color.io's shutdown — fast, lazy colour consistency for IG-style photos that feels premium, with no sliders-and-curves complexity.

## How it works

The colour match runs client-side. Images are processed in a **Web Worker** (UI never blocks), and the colour transfer works in **OKLab** space — a perceptually-uniform colour space — using the statistical mean/standard-deviation transfer method, so grades land naturally instead of clipping.

```mermaid
flowchart LR
  U[Upload photo] --> P[Decode to pixels]
  R[Pick reference look] --> T
  P --> T[Color transfer in OKLab<br/>mean/σ matching · Web Worker]
  T --> I[Intensity blend]
  I --> V[Live preview]
  V --> E[Export]
```

## Features

- **Drag-and-drop upload** with instant preview
- **Curated reference looks** gallery (responsive: grid, sidebar, mobile)
- **Intensity slider** to blend between original and full grade
- **Web-worker processing** so the UI stays responsive on large images
- **One-click export** of the graded result

## Stack

`React` · `TypeScript` · `Vite` · Web Workers · `culori` · OKLab colour space · statistical colour transfer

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
