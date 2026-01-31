# Phase 3: Color Matching - Research

**Researched:** 2026-01-31
**Domain:** OKLab color space, color transfer algorithms, perceptual color matching
**Confidence:** HIGH

<research_summary>
## Summary

Researched the ecosystem for implementing OKLab-based color matching in a browser-based photo editing application. The standard approach uses **Culori** (or Color.js) for color space conversions, the **Reinhard color transfer algorithm** adapted for OKLab, and **Web Workers with OffscreenCanvas** for performance with large images.

Key finding: OKLab is significantly better than CIELAB for color matching because it provides true perceptual uniformity without the blue-region hue shift problems. Color difference in OKLab is simply Euclidean distance—no complex CIEDE2000 formula needed. The Reinhard algorithm (mean/std matching in perceptual space) translates directly to OKLab and produces natural-looking results.

**Primary recommendation:** Use Culori for OKLab conversions, implement Reinhard-style color transfer in OKLab space, process large images in Web Workers, and use Color Thief for palette extraction from reference images.
</research_summary>

<standard_stack>
## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| culori | 4.0.2 | Color space conversions | Comprehensive OKLab support, tree-shakeable, well-maintained |
| colorthief | 2.4.0 | Palette extraction | Dominant color from reference images, MMCQ algorithm |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Color.js | 0.5.x | Alternative to Culori | If need more color spaces or gamut mapping |
| node-vibrant | 3.2.x | Semantic palette | If need Vibrant/Muted/Dark/Light categorization |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Culori | Color.js | Color.js has more spaces but larger bundle; Culori is simpler |
| Culori | better-color-tools | Smaller but less comprehensive; Culori recommended by its author |
| Canvas 2D | WebGL | WebGL 10-100x faster but more complex; start with Canvas, optimize if needed |

**Installation:**
```bash
npm install culori colorthief
```
</standard_stack>

<architecture_patterns>
## Architecture Patterns

### Recommended Project Structure
```
src/
├── lib/
│   ├── color/
│   │   ├── oklab.ts         # OKLab conversion utilities
│   │   ├── transfer.ts      # Reinhard-style color transfer
│   │   ├── histogram.ts     # Histogram computation
│   │   └── normalize.ts     # Auto-exposure normalization
│   ├── processing/
│   │   ├── worker.ts        # Web Worker for image processing
│   │   └── pipeline.ts      # Processing pipeline orchestration
│   └── palette/
│       └── extraction.ts    # Reference palette extraction
├── components/
│   ├── IntensitySlider/     # Transfer intensity control
│   └── ReferenceLooks/      # Curated reference gallery
└── hooks/
    └── useColorTransfer.ts  # React hook for transfer operations
```

### Pattern 1: Reinhard Color Transfer in OKLab
**What:** Transfer color statistics (mean + std) from reference to source image
**When to use:** All color matching operations
**Example:**
```typescript
// Source: Reinhard et al., adapted for OKLab
import { oklab, formatRgb } from 'culori';

interface ColorStats {
  meanL: number; meanA: number; meanB: number;
  stdL: number; stdA: number; stdB: number;
}

function computeStats(pixels: Uint8ClampedArray): ColorStats {
  // Convert pixels to OKLab, compute mean and std for each channel
  let sumL = 0, sumA = 0, sumB = 0;
  const count = pixels.length / 4;
  const labValues: Array<{l: number, a: number, b: number}> = [];

  for (let i = 0; i < pixels.length; i += 4) {
    const lab = oklab({ mode: 'rgb', r: pixels[i]/255, g: pixels[i+1]/255, b: pixels[i+2]/255 });
    labValues.push(lab);
    sumL += lab.l; sumA += lab.a; sumB += lab.b;
  }

  const meanL = sumL / count, meanA = sumA / count, meanB = sumB / count;

  // Compute std
  let varL = 0, varA = 0, varB = 0;
  for (const lab of labValues) {
    varL += (lab.l - meanL) ** 2;
    varA += (lab.a - meanA) ** 2;
    varB += (lab.b - meanB) ** 2;
  }

  return {
    meanL, meanA, meanB,
    stdL: Math.sqrt(varL / count),
    stdA: Math.sqrt(varA / count),
    stdB: Math.sqrt(varB / count)
  };
}

function transferColor(
  sourcePixels: Uint8ClampedArray,
  sourceStats: ColorStats,
  refStats: ColorStats,
  intensity: number = 1.0
): Uint8ClampedArray {
  const result = new Uint8ClampedArray(sourcePixels.length);

  for (let i = 0; i < sourcePixels.length; i += 4) {
    const lab = oklab({ mode: 'rgb', r: sourcePixels[i]/255, g: sourcePixels[i+1]/255, b: sourcePixels[i+2]/255 });

    // Reinhard transfer formula
    let newL = (lab.l - sourceStats.meanL) * (refStats.stdL / sourceStats.stdL) + refStats.meanL;
    let newA = (lab.a - sourceStats.meanA) * (refStats.stdA / sourceStats.stdA) + refStats.meanA;
    let newB = (lab.b - sourceStats.meanB) * (refStats.stdB / sourceStats.stdB) + refStats.meanB;

    // Apply intensity blend
    newL = lab.l + (newL - lab.l) * intensity;
    newA = lab.a + (newA - lab.a) * intensity;
    newB = lab.b + (newB - lab.b) * intensity;

    // Convert back to RGB
    const rgb = formatRgb({ mode: 'oklab', l: newL, a: newA, b: newB });
    // Parse and clamp...
    result[i] = /* r */; result[i+1] = /* g */; result[i+2] = /* b */; result[i+3] = sourcePixels[i+3];
  }

  return result;
}
```

### Pattern 2: Web Worker for Heavy Processing
**What:** Offload pixel operations to background thread
**When to use:** Images > 1MP or any operation taking > 16ms
**Example:**
```typescript
// worker.ts
import { oklab } from 'culori';

self.onmessage = (e: MessageEvent) => {
  const { imageData, refStats, intensity } = e.data;

  // Process pixels (CPU-intensive)
  const result = transferColor(imageData.data, computeStats(imageData.data), refStats, intensity);

  // Transfer back (zero-copy with transferable)
  self.postMessage({ data: result }, [result.buffer]);
};

// main thread
const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });

function processImage(imageData: ImageData, refStats: ColorStats, intensity: number): Promise<ImageData> {
  return new Promise((resolve) => {
    worker.onmessage = (e) => {
      const newImageData = new ImageData(e.data.data, imageData.width, imageData.height);
      resolve(newImageData);
    };
    worker.postMessage({ imageData, refStats, intensity }, [imageData.data.buffer]);
  });
}
```

### Pattern 3: OffscreenCanvas for Real-Time Preview
**What:** Use OffscreenCanvas in worker for canvas operations
**When to use:** Preview rendering while main thread stays responsive
**Example:**
```typescript
// main thread
const offscreen = canvas.transferControlToOffscreen();
worker.postMessage({ canvas: offscreen }, [offscreen]);

// worker
let offscreenCanvas: OffscreenCanvas;
self.onmessage = (e) => {
  if (e.data.canvas) {
    offscreenCanvas = e.data.canvas;
  }
  // Render directly to offscreen canvas
  const ctx = offscreenCanvas.getContext('2d');
  ctx.putImageData(processedImageData, 0, 0);
};
```

### Anti-Patterns to Avoid
- **Processing on main thread:** Any pixel-by-pixel operation on images > 500x500 will cause jank
- **Repeated color space conversions:** Convert once, cache OKLab values, convert back once
- **Copying large arrays:** Use transferable objects to zero-copy between threads
- **Synchronous processing:** Always use async/worker patterns for image operations
</architecture_patterns>

<dont_hand_roll>
## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| RGB ↔ OKLab conversion | Matrix math from scratch | Culori `oklab()` | Edge cases with gamma, clamping, precision |
| Perceptual color difference | Euclidean in RGB | Culori `differenceEuclidean('oklab')` | RGB distance ≠ perceived difference |
| Dominant color extraction | K-means from scratch | Color Thief | MMCQ algorithm handles edge cases |
| Histogram equalization | Manual CDF calculation | Canvas filter or proven algorithm | Off-by-one errors, performance |
| Gamma correction | Simple pow(x, 2.2) | Proper sRGB transfer function | sRGB uses piecewise function near black |

**Key insight:** Color science has decades of research behind it. Culori implements the exact matrices from CSS Color 4 spec. Color Thief implements proven quantization. Hand-rolling leads to subtle bugs that manifest as "colors look wrong" which are hard to debug.
</dont_hand_roll>

<common_pitfalls>
## Common Pitfalls

### Pitfall 1: Main Thread Blocking
**What goes wrong:** UI freezes during color transfer on large images
**Why it happens:** Pixel-by-pixel operations are O(n) where n = width × height × 4
**How to avoid:** Use Web Workers for all processing > 16ms; 4K image = 8M pixels = guaranteed freeze
**Warning signs:** Browser shows "page unresponsive" or animations stutter during processing

### Pitfall 2: Over-Saturated Results
**What goes wrong:** Color transfer produces garish, unrealistic colors
**Why it happens:** Std ratio scaling without clamping; some reference images have extreme stats
**How to avoid:** Clamp std ratios (e.g., max 2.0), implement intensity slider, preserve luminance channel more conservatively
**Warning signs:** Skin tones look orange/pink, shadows turn purple

### Pitfall 3: Memory Pressure on Large Images
**What goes wrong:** Tab crashes or slows to crawl on 4K images
**Why it happens:** Multiple copies of pixel data (original, working, result) = 3 × 8MP × 4 bytes = 96MB
**How to avoid:** Use transferable objects, process in chunks, release references aggressively
**Warning signs:** Browser memory in task manager spikes to GB range

### Pitfall 4: Ignoring Alpha Channel
**What goes wrong:** Transparent areas get colored or lost
**Why it happens:** Color transfer modifies all channels including alpha, or ignores it during conversion
**How to avoid:** Preserve alpha separately, skip fully transparent pixels
**Warning signs:** PNG transparency becomes opaque or weird colors appear at edges

### Pitfall 5: Inconsistent Color Space Assumptions
**What goes wrong:** Colors shift unexpectedly or look different on export
**Why it happens:** Mixing sRGB and linear RGB, or assuming canvas is sRGB when it might be display-p3
**How to avoid:** Always know your color space, use Culori's explicit mode system
**Warning signs:** Exported image looks different from preview, colors "pop" differently on different monitors
</common_pitfalls>

<code_examples>
## Code Examples

Verified patterns from official sources:

### Culori OKLab Conversion
```typescript
// Source: Culori documentation
import { oklab, formatHex, parse } from 'culori';

// RGB hex to OKLab
const color = oklab('#ff6347');
// { mode: 'oklab', l: 0.627, a: 0.138, b: 0.109 }

// OKLab to hex
const hex = formatHex({ mode: 'oklab', l: 0.7, a: 0.1, b: 0.05 });
// '#f4a07a'
```

### Color Thief Palette Extraction
```typescript
// Source: Color Thief documentation
import ColorThief from 'colorthief';

const colorThief = new ColorThief();
const img = document.querySelector('img');

// Get dominant color as [r, g, b]
const dominant = await colorThief.getColor(img);

// Get palette of 5 colors
const palette = await colorThief.getPalette(img, 5);
```

### Image Statistics in OKLab
```typescript
// Source: Reinhard algorithm adapted for OKLab
function getImageStats(imageData: ImageData) {
  const { data, width, height } = imageData;
  const count = width * height;

  let sumL = 0, sumA = 0, sumB = 0;
  const labs: Array<{l: number, a: number, b: number}> = [];

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] / 255;
    const g = data[i + 1] / 255;
    const b = data[i + 2] / 255;

    const lab = oklab({ mode: 'rgb', r, g, b });
    labs.push(lab);
    sumL += lab.l;
    sumA += lab.a;
    sumB += lab.b;
  }

  const meanL = sumL / count;
  const meanA = sumA / count;
  const meanB = sumB / count;

  let varL = 0, varA = 0, varB = 0;
  for (const lab of labs) {
    varL += (lab.l - meanL) ** 2;
    varA += (lab.a - meanA) ** 2;
    varB += (lab.b - meanB) ** 2;
  }

  return {
    meanL, meanA, meanB,
    stdL: Math.sqrt(varL / count),
    stdA: Math.sqrt(varA / count),
    stdB: Math.sqrt(varB / count)
  };
}
```

### Web Worker with Transferables
```typescript
// Source: MDN Web Workers documentation pattern
// worker.ts
self.onmessage = (e: MessageEvent<{ buffer: ArrayBuffer, width: number, height: number }>) => {
  const { buffer, width, height } = e.data;
  const pixels = new Uint8ClampedArray(buffer);

  // Process pixels...

  // Transfer back (zero-copy)
  self.postMessage({ buffer: pixels.buffer }, [pixels.buffer]);
};

// main.ts
const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });

async function processInWorker(imageData: ImageData): Promise<ImageData> {
  return new Promise((resolve) => {
    worker.onmessage = (e) => {
      const newData = new Uint8ClampedArray(e.data.buffer);
      resolve(new ImageData(newData, imageData.width, imageData.height));
    };

    // Transfer ownership to worker
    const buffer = imageData.data.buffer.slice(0);
    worker.postMessage(
      { buffer, width: imageData.width, height: imageData.height },
      [buffer]
    );
  });
}
```
</code_examples>

<sota_updates>
## State of the Art (2024-2026)

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| CIELAB + CIEDE2000 | OKLab + Euclidean | 2020-2022 | Simpler code, better hue linearity |
| Manual gamma math | Culori/Color.js | 2022+ | Correct sRGB handling built-in |
| Canvas 2D only | OffscreenCanvas + Worker | 2020+ | Non-blocking image processing |
| Sync image processing | Worker + Transferables | 2018+ | 60fps UI during heavy operations |

**New tools/patterns to consider:**
- **WebGPU:** Next-gen GPU access for image processing; not production-ready for broad browser support yet (2026), but coming fast
- **CSS oklch():** Native browser support for OKLab colors in CSS; useful for UI elements matching processed images

**Deprecated/outdated:**
- **Processing on main thread:** Always offload to workers for images > 500x500
- **Basic Canvas filters:** Limited compared to custom OKLab operations
- **sRGB assumptions:** Display-P3 is increasingly common; be explicit about color spaces
</sota_updates>

<open_questions>
## Open Questions

Things that couldn't be fully resolved:

1. **Optimal chunk size for tiled processing**
   - What we know: Large images should be processed in tiles to avoid memory pressure
   - What's unclear: Optimal tile size (1024×1024? 2048×2048?) for balancing overhead vs memory
   - Recommendation: Start with 1024×1024, benchmark, adjust based on target devices

2. **Skin tone detection without ML**
   - What we know: Academic papers use face detection + skin segmentation via ML
   - What's unclear: Whether simple hue-range detection is "good enough" for IG-style photos
   - Recommendation: Start without skin protection, add if users complain; consider chromatic adaptation

3. **Reference look storage format**
   - What we know: Could store as: (a) full image, (b) color statistics only, (c) 3D LUT
   - What's unclear: Best tradeoff for 20-30 curated looks
   - Recommendation: Store pre-computed stats (JSON, tiny) + thumbnail for UI; fastest approach
</open_questions>

<sources>
## Sources

### Primary (HIGH confidence)
- [Culori documentation](https://culorijs.org/api/) - OKLab conversion, interpolation, color difference
- [Björn Ottosson's OKLab paper](https://bottosson.github.io/posts/oklab/) - Original OKLab specification and formulas
- [Color.js documentation](https://colorjs.io/docs/spaces) - OKLab and related color space support
- [MDN OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas) - Worker canvas patterns

### Secondary (MEDIUM confidence)
- [Reinhard color transfer algorithm](https://pyimagesearch.com/2014/06/30/super-fast-color-transfer-images/) - Algorithm description (Python, verified applies to OKLab)
- [web.dev OffscreenCanvas](https://web.dev/articles/offscreen-canvas) - Performance patterns verified against MDN
- [Color Thief documentation](https://lokeshdhakar.com/projects/color-thief/) - Palette extraction usage

### Tertiary (LOW confidence - needs validation)
- Skin tone preservation: General principles from color grading articles; specific implementation needs testing
- Chunk processing tile sizes: Community recommendations, needs benchmarking
</sources>

<metadata>
## Metadata

**Research scope:**
- Core technology: OKLab color space for perceptual color matching
- Ecosystem: Culori, Color Thief, Web Workers, OffscreenCanvas
- Patterns: Reinhard color transfer, worker-based processing, statistics matching
- Pitfalls: Main thread blocking, memory pressure, over-saturation

**Confidence breakdown:**
- Standard stack: HIGH - Culori is well-documented, actively maintained, CSS Color 4 compliant
- Architecture: HIGH - Web Workers + OffscreenCanvas are standard patterns with broad browser support
- Pitfalls: HIGH - Common issues documented in multiple sources
- Code examples: HIGH - From official documentation or verified implementations

**Research date:** 2026-01-31
**Valid until:** 2026-03-02 (30 days - color library ecosystem is stable)
</metadata>

---

*Phase: 03-color-matching*
*Research completed: 2026-01-31*
*Ready for planning: yes*
