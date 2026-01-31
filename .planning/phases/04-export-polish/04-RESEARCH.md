# Phase 4: Export & Polish - Research

**Researched:** 2026-01-31
**Domain:** Client-side image export, responsive design, animations, accessibility
**Confidence:** HIGH

<research_summary>
## Summary

Phase 4 covers high-res export, mobile responsiveness, animations, and WCAG 2.1 compliance. This is largely commodity web development with well-established patterns, but research revealed important current specifications and best practices.

Key findings:
- Instagram updated aspect ratios in 2026 - now supports 3:4 (1080x1440) for feed posts alongside traditional 4:5, 1:1, and 9:16
- Canvas `toBlob()` is the recommended approach for image export (more memory-efficient than `toDataURL()`)
- Framer Motion remains the 2025-2026 standard for React animations, but CSS animations suffice for simple transitions
- WCAG 2.2 is now the baseline standard (supersedes 2.1), adding minimum 24x24px target sizes

**Primary recommendation:** Use native Canvas API with `toBlob()` for export, CSS animations for simple transitions (can add Framer Motion if needed), and shadcn/ui's built-in accessibility patterns.
</research_summary>

<standard_stack>
## Standard Stack

### Core (Already in Project)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| React | 19.x | UI framework | Already installed |
| Tailwind CSS | 4.x | Responsive design | Already installed |
| shadcn/ui | latest | Accessible components | Already installed, built-in a11y |

### Supporting (May Need)
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| framer-motion | 11.x | Complex animations | Only if CSS insufficient |
| file-saver | 2.x | Cross-browser download | Fallback for older browsers |

### NOT Needed
| Library | Why Skip |
|---------|----------|
| html2canvas | Not rendering DOM to image, working with actual canvas |
| react-to-image | Same - we have canvas data directly |
| GSAP | Overkill for UI animations in this app |

**Installation (if needed):**
```bash
npm install framer-motion
```

**Note:** Most Phase 4 features use built-in browser APIs and existing project dependencies.
</standard_stack>

<architecture_patterns>
## Architecture Patterns

### Pattern 1: Canvas Export with toBlob
**What:** Memory-efficient image export using native Canvas API
**When to use:** Exporting processed images to user downloads
**Example:**
```typescript
// Source: MDN Canvas toBlob documentation
async function exportImage(
  canvas: HTMLCanvasElement,
  format: 'png' | 'jpeg',
  quality: number = 0.92
): Promise<void> {
  return new Promise((resolve, reject) => {
    const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to create blob'));
          return;
        }

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `color-matched-${Date.now()}.${format}`;
        link.click();

        // Clean up to prevent memory leaks
        URL.revokeObjectURL(url);
        resolve();
      },
      mimeType,
      quality
    );
  });
}
```

### Pattern 2: Instagram Crop Presets
**What:** Pre-defined crop ratios matching IG specifications
**When to use:** Export options for different IG formats
**Example:**
```typescript
// Source: Buffer/SocialBee 2026 IG dimension guides
const IG_PRESETS = {
  feedSquare: { ratio: 1, width: 1080, height: 1080, label: 'Square (1:1)' },
  feedPortrait: { ratio: 4/5, width: 1080, height: 1350, label: 'Portrait (4:5)' },
  feedTall: { ratio: 3/4, width: 1080, height: 1440, label: 'Tall (3:4)' }, // NEW 2026
  story: { ratio: 9/16, width: 1080, height: 1920, label: 'Story/Reel (9:16)' },
  landscape: { ratio: 1.91, width: 1080, height: 566, label: 'Landscape (1.91:1)' },
} as const;

// Safe zone for Reels (content visible in all views)
const REEL_SAFE_ZONE = { width: 1080, height: 1420 }; // Center of 9:16
```

### Pattern 3: Responsive Image Container
**What:** Mobile-first responsive layout for image preview
**When to use:** Main preview area that adapts to screen size
**Example:**
```typescript
// Tailwind responsive pattern
function ImagePreview({ src }: { src: string }) {
  return (
    <div className="w-full aspect-[4/5] sm:aspect-square md:aspect-[4/3] lg:aspect-[16/9]">
      <img
        src={src}
        alt="Preview"
        className="w-full h-full object-contain"
      />
    </div>
  );
}
```

### Pattern 4: CSS-First Animations
**What:** Use CSS transitions for simple UI animations, reserve JS for complex cases
**When to use:** Button hovers, panel slides, fade effects
**Example:**
```css
/* Tailwind utilities - already available */
.transition-opacity { transition-property: opacity; }
.duration-200 { transition-duration: 200ms; }
.ease-out { transition-timing-function: cubic-bezier(0, 0, 0.2, 1); }

/* For enter/exit animations, use Tailwind's animation utilities */
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}
```

### Anti-Patterns to Avoid
- **Using toDataURL for large images:** Memory inefficient, use toBlob instead
- **Not revoking object URLs:** Memory leak, always call URL.revokeObjectURL()
- **Framer Motion for simple fades:** Overkill, CSS transitions suffice
- **Fixed pixel breakpoints:** Use Tailwind's responsive utilities instead
</architecture_patterns>

<dont_hand_roll>
## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Download trigger | Custom download logic | Native anchor + blob URL | Browser handles it |
| Accessible modals | Custom modal with focus trap | shadcn/ui Dialog | Focus management is complex |
| Accessible dropdowns | Custom dropdown | shadcn/ui DropdownMenu | ARIA patterns built-in |
| Responsive breakpoints | Custom media queries | Tailwind responsive | Consistent, tested |
| Touch gestures | Custom touch handlers | CSS touch-action or library | Edge cases on devices |

**Key insight:** The project already has shadcn/ui which provides accessible components. Use them rather than building custom interactive elements.
</dont_hand_roll>

<common_pitfalls>
## Common Pitfalls

### Pitfall 1: Memory Leaks from Object URLs
**What goes wrong:** Browser memory grows with each export
**Why it happens:** `URL.createObjectURL()` allocates memory that isn't auto-freed
**How to avoid:** Always call `URL.revokeObjectURL()` after download completes
**Warning signs:** Browser slowdown after multiple exports

### Pitfall 2: CORS Issues with External Images
**What goes wrong:** Canvas becomes "tainted" and toBlob fails
**Why it happens:** Drawing external images without CORS headers
**How to avoid:** Set `img.crossOrigin = "anonymous"` before loading, ensure server sends CORS headers
**Warning signs:** "SecurityError: Tainted canvas" in console

### Pitfall 3: Instagram Crops Content Unexpectedly
**What goes wrong:** Key parts of image cut off in IG grid or feed
**Why it happens:** Reels show as 9:16 fullscreen but crop to 4:5 in feed, 1:1 in grid
**How to avoid:** Use safe zone (1080x1420) for important content in Reels
**Warning signs:** User complaints about cropped exports

### Pitfall 4: Touch Target Too Small
**What goes wrong:** Mobile users can't tap buttons reliably
**Why it happens:** Desktop-sized buttons don't meet WCAG 2.2 minimum (24x24px)
**How to avoid:** Ensure all interactive elements are at least 44x44px (iOS guideline) or minimum 24x24px (WCAG)
**Warning signs:** Accessibility audits flag target size

### Pitfall 5: Focus Not Visible
**What goes wrong:** Keyboard users can't see where focus is
**Why it happens:** Custom styles override browser focus indicators
**How to avoid:** Use Tailwind's `focus-visible:ring-2` or similar visible focus states
**Warning signs:** Tab navigation feels "lost"
</common_pitfalls>

<code_examples>
## Code Examples

### Export with Format Options
```typescript
// Source: MDN toBlob + community patterns
interface ExportOptions {
  format: 'png' | 'jpeg';
  quality?: number; // 0-1, only for jpeg
  preset?: keyof typeof IG_PRESETS;
}

async function exportToFile(
  sourceCanvas: HTMLCanvasElement,
  options: ExportOptions
): Promise<void> {
  const { format, quality = 0.92, preset } = options;

  let canvas = sourceCanvas;

  // Apply crop preset if specified
  if (preset) {
    const { width, height } = IG_PRESETS[preset];
    canvas = cropToAspect(sourceCanvas, width, height);
  }

  const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Export failed'));
          return;
        }

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `colormatch-${preset || 'custom'}-${Date.now()}.${format}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        resolve();
      },
      mimeType,
      format === 'jpeg' ? quality : undefined
    );
  });
}
```

### Accessible Export Button Group
```tsx
// Using shadcn/ui components for accessibility
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

function ExportMenu({ onExport }: { onExport: (opts: ExportOptions) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button>Export</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onClick={() => onExport({ format: 'png' })}>
          PNG (Lossless)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onExport({ format: 'jpeg', quality: 0.92 })}>
          JPEG (Smaller file)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onExport({ format: 'jpeg', preset: 'story' })}>
          Instagram Story (9:16)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onExport({ format: 'jpeg', preset: 'feedPortrait' })}>
          Instagram Feed (4:5)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
```

### Simple Fade Animation (CSS)
```tsx
// No Framer Motion needed for basic transitions
function FadeIn({ children, show }: { children: React.ReactNode; show: boolean }) {
  return (
    <div
      className={`
        transition-opacity duration-200 ease-out
        ${show ? 'opacity-100' : 'opacity-0 pointer-events-none'}
      `}
    >
      {children}
    </div>
  );
}
```
</code_examples>

<sota_updates>
## State of the Art (2025-2026)

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| WCAG 2.1 | WCAG 2.2 baseline | Late 2023 | Min 24x24px targets, focus appearance |
| IG 4:5 max | IG 3:4 (1080x1440) | 2026 | New taller feed post option |
| toDataURL | toBlob | Best practice | Better memory for large images |
| Always Framer Motion | CSS-first, FM when needed | 2025 consensus | Smaller bundles |

**New considerations:**
- Instagram compresses to 1080p regardless of upload resolution - no benefit to exporting higher
- WCAG 2.2 adds Focus Appearance requirements - ensure visible focus states
- Mobile Safari has specific touch behavior - test on real iOS devices

**Still valid:**
- Canvas API for image manipulation
- Tailwind for responsive design
- shadcn/ui for accessible components
</sota_updates>

<open_questions>
## Open Questions

1. **WebP Export Support**
   - What we know: Modern browsers support WebP in toBlob
   - What's unclear: User familiarity with WebP format, Instagram's handling
   - Recommendation: Offer PNG/JPEG only initially, WebP as future enhancement

2. **HEIC Support**
   - What we know: iPhone photos often in HEIC format
   - What's unclear: If our upload flow handles HEIC (browser may convert)
   - Recommendation: Test HEIC uploads in Phase 2, document any issues
</open_questions>

<sources>
## Sources

### Primary (HIGH confidence)
- [MDN Canvas toBlob](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob) - Export API reference
- [Buffer Instagram Size Guide 2025](https://buffer.com/resources/instagram-image-size/) - IG dimensions
- [SocialBee Instagram 2026 Update](https://socialbee.com/blog/instagram-aspect-ratio-and-image-size/) - 3:4 ratio news
- [WCAG 2.2 Overview](https://madecurious.com/curiosities/wcag22-building-accessible-futures/) - New requirements

### Secondary (MEDIUM confidence)
- [Motion.dev Framer Motion guide](https://motion.dev/blog/do-you-still-need-framer-motion) - Animation decisions
- [React Accessibility Guide](https://www.allaccessible.org/blog/react-accessibility-best-practices-guide) - React a11y patterns
- [TillItsDone FM vs CSS](https://tillitsdone.com/blogs/framer-motion-vs-css-in-react/) - Animation comparison

### Tertiary (verified against official docs)
- Community patterns for canvas export - verified with MDN
- IG safe zones - verified across multiple 2026 sources
</sources>

<metadata>
## Metadata

**Research scope:**
- Core technology: Canvas API, native browser features
- Ecosystem: Existing project stack (Tailwind, shadcn/ui)
- Patterns: Export, responsive, accessibility
- Pitfalls: Memory, CORS, touch targets, focus

**Confidence breakdown:**
- Standard stack: HIGH - using existing deps + native APIs
- Architecture: HIGH - well-documented patterns
- Pitfalls: HIGH - documented in official sources
- Code examples: HIGH - from MDN and official docs

**Research date:** 2026-01-31
**Valid until:** 2026-03-31 (60 days - stable domain, IG specs may update)
</metadata>

---

*Phase: 04-export-polish*
*Research completed: 2026-01-31*
*Ready for planning: yes*
