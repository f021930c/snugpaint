# Feature Specification (Ages 3–7)

**Status:** `CONFIRMED` (Production-ready live implementation)  
**Last Updated:** 2026-12-26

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

## 6. Things To Do (Planned Roadmap)
### Kid Delight (Ages 3–7)
- [x] **"My Gallery / My Art" Shelf on Home:** Colourful top row (`my-art-shelf`) showing the child's own coloured drawings with live coloured thumbnails for 1-tap viewing or resuming.
- [x] **"I'm Done!" Celebration Burst:** Star/confetti pop animation + cheerful fanfare chime (`CelebrationBurst.tsx`, `playCelebrationFanfare()`, `playStarPopSound()`) when saving a picture, with 10 tappable floating smiley stars kids can pop.
- [x] **Kid Stickers & Stamps:** Purple 3D Sticker tool (`engine/stickers.ts`) with 8 tap-to-place vector stickers (Star, Heart, Rainbow, Crown, Smiley Sun, Paw Print, Flower, Butterfly) stamped directly onto the canvas (undoable, auto-saved, printable).
- [x] **Glitter / Magic Texture Brush:** Magenta 3D Glitter wand tool (`glitter` in `canvasEngine.ts`) painting a shimmering base in the selected colour with scattered 4-point white/gold/pastel sparkles and crystalline chimes.
- [x] **Mute / Sound On Toggle:** Friendly tactile Speaker button (`SoundToggleButton` in `PopupChrome.tsx`, persisted in `localStorage`) in the top corner of Home and Workspace for quiet places.

### Frustration-Free Colouring for Little Hands
- [x] **"Stay Inside the Lines" Mode (Ages 3–5):** Teal 3D toggle button (`stay-inside-lines-btn`) right inside the tools bar (1×9 zero-scroll row on portrait mobile, 2×5 zero-scroll grid on landscape mobile, 1×9 column on desktop); uses `computeRegionMask()` + GPU canvas clipping (`destination-in`) so Pencil, Marker, Brush, Rainbow, and Glitter strokes stay neatly inside the touched region without crossing black outlines.
- [ ] **Age Mode Switch (`Little Kids 3–4` vs `Big Kids 5–7`):** Simplified big-button toolbar + 12 bright colours + Stay Inside the Lines for 3–4; full toolset + Rainbow Picker + Zoom for 5–7.
- [ ] **Big "Continue Painting" Card:** One-tap resume card on Home for the last unfinished drawing (zero reading required).
- [x] **Spoken Colour Names (Offline `speechSynthesis`) & High-Contrast Focus:** Friendly offline voice speaks colour names (*"Cherry Red"*, *"Sunny Yellow"*, *"Sky Blue"*) on swatch tap (`speakColourName()`), paired with `VoiceToggleButton` and global `:focus-visible` high-contrast rings; added Safari / iOS Safari Web Audio gesture unlock (`unlockAudioForSafari()`).

### Parent Peace of Mind & Play Store Polish
- [x] **Simple Parent Gate (`ParentGateModal.tsx`):** Random math sum (`"What is a + b?"` with 3 big 3D answer buttons) + 2-second Press & Hold pill protecting the Parents Hub (5-minute session grace window), while keeping footer Privacy/Terms links directly accessible.
- [x] **One-Tap Drawing Backup & Restore (`storage/backup.ts`, `ParentsHubModal.tsx`):** 100% offline single-file `.snugpaint` export & safe-merge restore (preserves newer drawings) + storage summary + double-confirmed Clear All Saved Art inside the Sky Blue 3D Parents Hub.
- [ ] **Print Blank or Coloured A4 Option:** Choose between printing the child's coloured artwork or the clean blank line-art page for physical crayons.

### Reliability, Content & Protection
- [ ] **Switch GitHub Repo (`f021930c/snugpaint`) to Private:** Prevent external cloning of source code & artwork (host APK directly on `colouring.faleiro.uk/download/snugpaint.apk`).
- [ ] **Auto Build-ID Cache Busting + Footer Live/Offline Indicator:** Embed unique build ID in `/api/version` + show tiny `● Live · v0.0.26` / `○ Offline Cache` status in footer; optionally have Refresh button check `/api/version` too.
- [x] **Fix `nature-places/cosy-treehouse-ladder`:** Regenerated with a clean, properly aligned symmetrical wooden ladder and visually verified.
- [ ] **Grow New Categories to 15–20+ Unique Drawings Each:** *Cartoons & Superheroes*, *Holidays & Parties*, *Sports & Games*, *ABC & Numbers*, *Community Helpers*, and *Clothes & Style*.
