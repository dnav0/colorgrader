# Roadmap: ColorMatch Pro

## Overview

Build a minimalist photo color matching web app for casual IG creators. Start with React + shadcn/ui foundation, add drag-drop upload with instant preview, implement OKLab color matching with curated reference looks, then polish with export options and mobile responsiveness.

## Domain Expertise

None

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

- [x] **Phase 1: Foundation** - React + Tailwind + shadcn/ui setup with dark mode UI shell
- [x] **Phase 2: Upload & Preview** - Drag-drop image upload with instant preview display
- [x] **Phase 3: Color Matching** - OKLab matching engine, reference looks, intensity slider
- [x] **Phase 4: Export & Polish** - High-res export, mobile responsive, animations

## Phase Details

### Phase 1: Foundation
**Goal**: Set up React project with Tailwind CSS, shadcn/ui components, and dark mode UI shell (image-dominant layout)
**Depends on**: Nothing (first phase)
**Research**: Unlikely (established patterns)
**Plans**: TBD

Plans:
- [x] 01-01: Project scaffolding and shadcn/ui setup
- [x] 01-02: Dark mode UI shell with image-dominant layout

### Phase 2: Upload & Preview
**Goal**: Implement drag-drop photo upload (JPG/PNG, 4K, 50MB) with instant preview and side-by-side comparison view
**Depends on**: Phase 1
**Research**: Unlikely (standard file handling)
**Plans**: TBD

Plans:
- [x] 02-01: Drag-drop upload component with validation
- [x] 02-02: Image preview and side-by-side comparison view

### Phase 3: Color Matching
**Goal**: Build OKLab-based color matching with 20-30 curated reference looks, custom reference upload, intensity slider, and auto-suggestions
**Depends on**: Phase 2
**Research**: Likely (perceptual color algorithms)
**Research topics**: OKLab color space implementation in JavaScript, color histogram matching techniques, skin tone preservation in color grading, auto-exposure normalization
**Plans**: TBD

Plans:
- [x] 03-01: OKLab color matching algorithm implementation
- [x] 03-02: Reference looks gallery and custom upload
- [x] 03-03: Intensity slider with real-time preview

### Phase 4: Export & Polish
**Goal**: Add high-res export (PNG/JPG with IG crop options), mobile responsiveness, smooth animations, and WCAG 2.1 compliance
**Depends on**: Phase 3
**Research**: Unlikely (standard patterns)
**Plans**: TBD

Plans:
- [x] 04-01: High-res export with format options
- [x] 04-02: Mobile responsive and animations
- [x] 04-03: Accessibility compliance

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation | 2/2 | Complete | 2026-01-31 |
| 2. Upload & Preview | 2/2 | Complete | 2026-01-31 |
| 3. Color Matching | 3/3 | Complete | 2026-01-31 |
| 4. Export & Polish | 3/3 | Complete | 2026-01-31 |
