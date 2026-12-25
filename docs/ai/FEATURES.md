# Feature Specification (Ages 3–7)

**Status:** `CONFIRMED` (Production-ready live implementation)  
**Last Updated:** 2026-12-25

## 1. Colouring Tools (`frontend/src/components/ColouringWorkspace.tsx` + `src/engine/`)
- **Cute Tool Animations & Tactile Web Audio (`src/engine/sounds.ts` + `src/index.css`):** Every tool has its own hover + click animation (bucket pour tilt, pencil scribble, brush swoosh, rainbow sparkle spin, eraser rub) and distinct selection sound (`playToolSelectSound()`), plus live drawing sounds (`DrawingSoundController`) modulated by stroke speed:
  - **Paint Bucket (Tap-to-Fill):** Tap inside any enclosed region to fill cleanly without crossing black outlines, playing a bubbly water-pour splash (`playBucketSplashSound()`). **Scroll/Pinch Safe:** waits for a clean tap (`<10px` movement on `pointerup`); dragging pans/scrolls when zoomed in and 2-finger pinch cancels any pending tap so accidental paint drops never happen.
  - **Crayon / Pencil:** Textured, slightly grainy stroke with a gentle pencil-on-paper scratch sound while drawing.
  - **Marker / Felt-Tip:** Smooth, bold, vibrant colours with a warm felt-tip glide sound while drawing.
  - **Paintbrush:** Soft edges, responds to active stylus pressure, with a silky bristle whisper sound while painting.
  - **Magic / Rainbow Brush:** Fun cycling rainbow colour stroke with twinkling pentatonic fairy chimes while drawing.
  - **Eraser:** Multiple sizes; erases only the child's colouring—never the black line art—with a soft rubber rub sound.
- **Floating Brush Size Picker:** 4 big visual thickness dots (Small, Medium, Large, Giant) pop up cleanly **above** the tool bar when any brush/drawing tool is selected and automatically hide immediately on selection, on canvas touch, or after 5 seconds (`brush-size-popover`).
- **2-Row Zero-Scroll Colour Palette + Rainbow Custom Colour Picker (`src/components/RainbowColourPicker.tsx`):** All 16 swatches (Rainbow Picker + 15 kid colours) display in **2 neat rows of 8** on mobile portrait (zero horizontal or vertical scrolling!) and 2 vertical columns on landscape/desktop.

## 2. Kid-Safe Canvas Controls & Tactile Audio/Animations (`ColouringWorkspace.tsx`, `src/engine/sounds.ts`, `src/index.css`)
- **Undo & Redo:** Big curved arrows (25-step history).
- **Animated Trash / Clear (`CuteTrashIcon`):** Hinged trash lid flips open on hover, bounces on click with a soft lid-pop (`playTrashLidPop()`), opens a visual "Start fresh?" modal, plays a clean Mac-style paper-crumple sound (`playMacTrashSound()`) on confirm, and remains 1-tap undoable.
- **Animated Print (`CutePrinterIcon`):** Paper sheet rolls out of the printer slot on hover and click, plays a gentle printer paper-feed whir + chime (`playPrinterSound()`), and opens a clean full-page iframe print dialog.
- **Animated Save / Download PNG (`CuteDownloadIcon`):** Arrow dips on hover and drops in on click with a cheerful two-note crystal chime (`playDownloadSound()`) while downloading a flattened high-res PNG.
- **Responsive Tool Layout:** Tool & colour rails dock along the **bottom in portrait** and along the **sides in landscape**, respecting safe-area insets.
- **Colour Reference "Peek" Toggle:** Optional collapsible reference card when available.
- **Zoom & Pan:** Two-finger pinch-to-zoom & pan + `+` / `−` / `Reset` buttons + 1-finger pan when zoomed in with Paint Bucket.
- **Auto-Save & Coloured Thumbnails:** Saves progress to IndexedDB only after actual drawing/filling (`isDirtyRef`) and renders live coloured thumbnail previews + `Coloured` badge inside category grids.

## 3. Home Shelf, Sync & Branding (`frontend/src/components/HomeView.tsx`)
- **Header & Tagline:** Transparent tightly-cropped horizontal wordmark (`public/logo-wordmark.png`) inside semantic `<h1>` (full SEO title in `alt`), paired with the cute kid-readable tagline **`Tap, Paint & Play!`**.
- **8 Completely Distinct, Zero-Overlap Categories (225 globally unique studio drawings):** *Animals* (81), *Fantasy & Magic* (35), *Vehicles & Transport* (28), *Nature & Places* (21), *Food & Treats* (16), *Under the Sea* (15), *Space & Robots* (15), *Toys & Music* (14). Enforced globally unique via SHA-256 & slug in `backend/import_curated.py`.
- **Animated Colourful Refresh Button & Automatic Full-Offline Sync:** Bold rounded dual-arrow `ChunkyRefreshIcon` visible on phones and desktop; tapping triggers a smooth spin, pops up a cute centered modal alert card (`sync-toast`) reporting how many new pictures were downloaded from the server (or up-to-date/offline status), and automatically background-caches all thumbnails & full-res drawings into IndexedDB for 100% offline play (no separate "Save Offline" button needed).
- **Zero Public Admin UI:** Public `/admin` frontend & backend endpoints were removed; new artwork is ingested strictly server-side (`import_curated.py`, `generate_cf_flux.py`, or `data/inbox/` watcher).

## 4. Legal, Privacy & Parent-Only Cookie Notice
- **Parent-Only Cookie & Offline Storage Popup (`src/components/CookieConsentModal.tsx`):** Shown on first visit (`snugpaint_parent_cookie_consent_v1` in `localStorage`) with a **PARENTS & GUARDIANS ONLY** badge, friendly rounded card, animated colourful buttons, and plain-English zero-tracking disclosure.
- **Production Legal Modal (`src/components/LegalModal.tsx`):** Clean production **Privacy & Kids Safety** (UK Children's Code / GDPR / COPPA aligned), **Terms & Liability**, and **Cookies & Data** disclosure table covering both `colouring.faleiro.uk` and `uk.faleiro.snugpaint`.

## 5. Testing Matrix (Production Readiness)
| Category | Viewports / Conditions |
| :--- | :--- |
| Phones | 390×844 (portrait & landscape) |
| Tablets | 768×1024, 1024×768 (portrait & landscape) |
| Desktops | 1440×900 |
| Input Modes | Finger touch, Active stylus (pen + palm rejection), Mouse, Bucket tap-vs-drag |
| Network Modes | Online first load, Offline reload, Offline → Online incremental sync, Auto cache-busting on version bump |
