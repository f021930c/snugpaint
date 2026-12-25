# Architecture & Tech Stack

**Status:** `PROPOSED` (awaiting user confirmation)  
**Status:** `CONFIRMED` (Tech stack & architecture locked in — see ADR-005 to ADR-008)  
**Last Updated:** 2026-12-25

## Recommended Stack (Zero-Cost, Production-Ready, Offline-First)

### 1. Frontend: Progressive Web App (PWA)
- **Framework:** React + TypeScript + Vite (or lightweight SvelteKit / Preact — React + Vite recommended for ecosystem & maintainability).
- **Styling:** Tailwind CSS (mobile-first, fluid responsive layouts, `dvh`/`svh` viewport units, safe-area insets).
- **Installable & Offline:** `vite-plugin-pwa` (Workbox Service Worker for app shell, activating updates on **next launch**—never mid-drawing) + **IndexedDB** (`idb`) for atomic single-transaction storage of catalog metadata + downloaded artwork blobs + kids' saved drawings/progress.
- **Storage Resilience:** Call `navigator.storage.persist()` on launch, guide parents to "Add to Home Screen" (mitigates Safari's 7-day eviction), check storage quota before downloading new packs, and include PNG export.
- **Zero Registration & Zero External Calls:** No accounts, analytics, cookies, or third-party scripts/fonts; bundle all assets locally with strict CSP & framing headers.

### 2. Drawing & Colouring Engine (Pure TS Module, Framework-Independent)
- **Decoupled Architecture:** Canvas engine lives in a standalone TypeScript module (`src/engine/`) independent of React for clean unit testing and maintainability.
- **Artwork-Coordinate System:** All strokes and fills operate in fixed internal artwork coordinates (capped resolution for older tablets), so screen rotation, resize, and pinch-zoom never misalign drawings.
- **Multi-Layer Canvas Architecture:**
  1. **Base / Colour Layer:** Where fills and brush strokes are drawn.
  2. **Line-Art Overlay Layer (Alpha-locked):** Crisp black outlines rendered on top so kids can never accidentally colour over or erase the black lines!
  3. **Preview / Active Stroke Layer:** Smooth 60–120fps stroke rendering before committing to undo history.
- **Touch & Active Stylus Handling:**
  - Unified **Pointer Events API** (`pointerdown`, `pointermove`, `pointerup`, `pointercancel`) with `touch-action: none` on the canvas.
  - `e.pointerType === 'pen'` vs `'touch'`: **palm rejection** (cancel an in-progress touch stroke immediately if a `pen` pointer arrives) and **pressure sensitivity** (`e.pressure`) with graceful fallback to steady width.
  - **Clean Gesture Cancellation:** If a second finger lands for pinch-to-zoom, cleanly cancel any micro-stroke started by the first finger.
  - **Coalesced Events (`getCoalescedEvents()`)** for silky-smooth curves on high-refresh-rate tablets (120Hz iPad / Galaxy Tab).
- **Flood Fill (Paint Bucket):**
  - Fast scanline flood-fill on Uint32Array typed arrays using the normalized line-art mask as boundaries, with 1–2px edge dilation (zero white halos), supporting PNG, PDF-extracted pages, and SVG seamlessly.

### 3. Backend & Sync Server (Port `8080`) — CONFIRMED
- **Framework:** **Python FastAPI + Uvicorn** (uses pre-installed Python `3.14.4`) serving:
  - The built static PWA frontend (`frontend/dist/`).
  - `GET /api/catalog` — Versioned JSON manifest of all books & colouring pages (id, book, title, version, SHA-256 checksums, thumbnail/reference/line-art URLs, updated_at).
  - `GET /api/drawings/{id}` — Static cached line-art, thumbnail, and reference image files with `ETag` / `Cache-Control`.
  - **Password-protected `/admin` Upload UI & API** (`POST /api/admin/upload`, `DELETE /api/admin/drawings/{id}`) supporting PNG/SVG/PDF uploads (with automatic PDF page extraction & adaptive line-art normalization).
  - **Server Folder Watcher:** Watches `data/inbox/` so dropping PNG/SVG/PDF files directly onto the server automatically ingests them and updates `catalog.json`.
- **Storage:** Filesystem (`data/drawings/`, `data/thumbnails/`, `data/references/`) + versioned `data/catalog.json` — zero external DB server or migrations needed, trivial backups.

### 4. Offline Sync Flow (Resilient & Safari/iOS-Safe)
1. **Triggers:** Sync runs on **app launch**, **`visibilitychange` (app becomes active)**, and **`online` event** (never relying on Background Sync API, which Safari/Firefox do not support).
2. **Atomic Diff & Verify:** Fetch `GET /api/catalog` (versioned JSON with **SHA-256** checksums and immutable content-hashed filenames; server writes assets *before* updating `catalog.json`).
   - **If online:** Compare against local IndexedDB catalog -> download only new/changed assets -> verify SHA-256 integrity -> commit artwork blob + metadata in a **single atomic IndexedDB transaction** -> silently update UI with a "New drawings added!" badge.
   - **If offline or server unreachable:** Immediately load local IndexedDB copies with zero errors.
3. **Never Destructive:** Never delete locally cached artwork when the server is unreachable; always protect unfinished/saved child drawings even if an admin withdraws a page later.
4. **HTTPS:** Confirmed active on `https://colouring.faleiro.uk` (reverse proxy/Cloudflare → `http://10.10.10.221:8080`), enabling full Service Worker & PWA caching.

### 5. Automated Testing & QA Strategy
- **Unit Tests:** Vitest (flood-fill algorithm, undo/redo stack, sync diffing, IndexedDB storage).
- **E2E & Cross-Resolution Tests:** Playwright running automated tests across:
  - Mobile portrait & landscape (e.g., 375×667, 390×844)
  - Small & large tablets (e.g., 768×1024, 1024×1366, landscape & portrait)
  - Desktop / Chromebook (1280×800, 1440×900, 1920×1080)
  - Simulated touch & pen pointer events + offline mode (`context.setOffline(true)`).
- **Visual Verification:** Automated screenshot capture at every breakpoint to verify zero overlapping UI, large tap targets, and clean canvas fit.
