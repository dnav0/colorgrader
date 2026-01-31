# ColorMatch Pro

## What This Is

A web app for effortless photo color matching, targeting casual creators (fitness/lifestyle IG posters) who want to match their photos to a loved look in seconds. Built to fill the gap left by match.color.io's shutdown — delivering immediate, dopamine-driven previews without complexity or thinking.

## Core Value

Quick, lazy color consistency for IG-style photos that feels premium and builds trust through beautiful, natural-looking results.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Drag-and-drop photo upload (JPG/PNG, up to 4K, 50MB limit) with instant preview
- [ ] 20-30 curated reference looks (fitness/gym niche: warm sunset gym, cool moody lift, etc.) from stock photos
- [ ] Upload custom reference image option
- [ ] One-click color matching using perceptual algorithms (OKLab for color harmony)
- [ ] Auto-exposure and skin tone preservation in matching
- [ ] Single intensity slider (0-100% blend) with real-time updates
- [ ] Side-by-side preview (original vs matched) for A-B comparison
- [ ] High-res export (lossless PNG/JPG, IG-optimized crop options)
- [ ] Minimalist dark mode interface (image dominates 80% of screen)
- [ ] Smooth animations for previews (fade-in effect)
- [ ] Mobile-responsive design
- [ ] Auto-suggest 3-5 reference looks on upload
- [ ] WCAG 2.1 accessibility compliance

### Out of Scope

- Video support — phased for post-MVP (tease as "coming soon" in footer)
- Payments/monetization — add pay-to-export via Stripe post-validation
- User accounts/authentication — anonymous guest mode only
- Batch processing — single photo focus
- Social sharing integrations — manual download/share
- AI-powered features — keep it simple algorithms
- Advanced sliders/controls — single intensity slider only
- Analytics dashboard — gather feedback manually
- PWA/offline mode — online-only for beta, skip complexity

## Context

**Origin:** Built to replace match.color.io which shut down, leaving casual creators without a simple color matching tool.

**Target Users:**
- Primary: Casual Fitness Creator (25-35, IG hobbyist posting gym/lifting photos)
- Secondary: Lifestyle Hobbyist (18-30, intermittent photo editor seeking quick aesthetic upgrades)

**User Pain Points:**
- Frustrated by bloated alternatives with too many features
- Want "permission to be lazy" — results in <1 minute
- Need trust in results (natural skin tones, no artifacts)
- Miss the simplicity of color.io

**Aesthetic Bar:** Curated references must have consistent skin tones, pleasing harmony, no extremes/artifacts. If a look feels "Instagram filter-y" or artificial, cut it. Fewer options > more trust.

**Beta Strategy:** 100-500 users via organic channels (Reddit/X, Melbourne creator meetups) to validate "this looks good" feedback before adding payments/video.

## Constraints

- **Budget**: <$50/month hosting — Vercel free/hobby tier, avoid paid APIs where possible
- **Mobile**: Must work well on mobile — non-negotiable for IG creator audience
- **Performance**: <3s processing/previews — users expect instant gratification
- **Timeline**: 7-14 days to polished beta — scope locked to prevent creep
- **No User Data**: Anonymous guest mode, temp processing only, no storage

## Tech Stack

- **Frontend**: React + Tailwind CSS + shadcn/ui components (via MCP server)
- **Backend**: Vercel Serverless Functions (Node.js)
- **Processing**: Hybrid — simple ops client-side (Canvas/WebGL), complex matching server-side
- **Color Algorithms**: OKLab perceptual color space for natural matching
- **Hosting**: Vercel (frontend + serverless API)
- **CI/CD**: GitHub Actions

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Tailwind + shadcn/ui | Fast iteration, clean dark mode, beautiful components | — Pending |
| Stock photos for refs | No IP risk, consistent quality, curate for niche | — Pending |
| Hybrid processing | Best of both: instant client-side feel + powerful server algorithms | — Pending |
| Vercel serverless | Simple deployment, cold starts acceptable for MVP scale | — Pending |
| Skip PWA/offline | Reduces complexity, online-only fine for validation | — Pending |
| No user accounts | Zero friction, anonymous guest mode, no data to protect | — Pending |

---
*Last updated: 2026-01-31 after initialization*
