# Architecture & Tech Stack

**Status:** `CONFIRMED` (Production architecture live on `https://colouring.faleiro.uk` + signed Android APK/AAB)  
**Last Updated:** 2026-12-26

## 1. Frontend: Lightweight Offline-First PWA (`frontend/`)
- **Framework:** React + TypeScript + Vite (`~71 kB` gzipped JS, `~9 kB` gzipped CSS).
- **Styling & Animations:** Tailwind CSS v4 + custom keyframe animations in `src/index.css` (pop-in, gradient flow, float, rolling printer paper, flipping trash lid, dipping download arrow; all honour `prefers-reduced-motion`).
- **Offline Shell & Auto Cache-Busting:**
  - `vite-plugin-pwa` (Workbox Service Worker, next-launch updates) + **IndexedDB** (`src/storage/db.ts`) for atomic single-transaction storage of books, pages, SHA-256 verified artwork blobs, and children's saved drawings + coloured thumbnail previews.
  - `src/storage/cacheBust.ts` checks `/api/version` (`Cache-Control: no-store`) on launch and clears stale Cache Storage / catalog caches on version/redesign deploys while **always preserving children's saved `drawings`**.
- **SEO & Routing:** Real History API URLs (`/`, `/category/{bookId}`, `/category/{bookId}/{pageId}`) synced with dynamic `<title>`, `<meta name="description">`, canonical URLs, Open Graph, Twitter Cards, and JSON-LD (`WebApplication`, `MobileApplication`, `BreadcrumbList`).
- **Zero External Calls / Zero Trackers:** No accounts, analytics, ads, or external CDNs; strict CSP headers; parent-only Cookie & Storage consent modal (`CookieConsentModal.tsx`).

## 2. Drawing Engine & Web Audio (`frontend/src/engine/`)
- **Decoupled Canvas 2D Engine (`canvasEngine.ts`, `floodFill.ts`, `palette.ts`):** Pure TypeScript module independent of React.
  - Fixed internal artwork coordinates so zoom, resize, and rotation keep strokes aligned.
  - Two stacked layers: base Colour Layer + alpha-locked black Line-Art Overlay Layer on top.
  - Fast scanline flood-fill (`Uint32Array`) with 1px anti-alias dilation (zero white halos).
  - Pointer Events with `touch-action: none`, active stylus palm rejection, pressure sensitivity, coalesced events, 2-finger pinch-to-zoom/pan, and tap-only Paint Bucket (prevents accidental drops when scrolling/panning).
- **Lightweight Web Audio UI Sounds (`sounds.ts`):** Zero-dependency procedural Web Audio synthesizer for `playTrashLidPop()`, `playMacTrashSound()` (clean Mac-style paper crumple), `playPrinterSound()` (gentle roller whir + paper slide + chime), and `playDownloadSound()` (two-note crystal chime).

## 3. Backend Server (`backend/`, Port `8080`)
- **Framework:** Python 3.14 FastAPI + Uvicorn serving:
  - Built static PWA (`frontend/dist/`) with server-side SEO meta/OG/BreadcrumbList injection (`_inject_route_seo`).
  - `GET /api/health`, `GET /api/version` (`no-store`), `GET /api/books`, `GET /api/books/{book_id}/pages`, `GET /api/catalog`.
  - `GET /api/assets/{filename}` (`Cache-Control: public, max-age=31536000, immutable`).
  - `GET /download/snugpaint.apk`, `GET /.well-known/assetlinks.json`, dynamic `GET /sitemap.xml`.
- **Anti-Scraping, AI-Crawler Honeypot & Hardening (`backend/app/security.py`):**
  - `robots.txt` + `X-Robots-Tag: noai, noimageai` explicitly block AI training crawlers (`GPTBot`, `CCBot`, `ClaudeBot`, `Google-Extended`, `Bytespider`, `PerplexityBot`, `Meta-ExternalAgent`, etc.) and site rippers (`HTTrack`, `Scrapy`, `Wget`) while allowing `Googlebot`, `Googlebot-Image`, `Bingbot`, and `DuckDuckBot` for SEO.
  - Server middleware diverts blocked AI crawlers, site rippers, bulk `/api/catalog` probes, and IPs that trip hidden honeypot endpoints (`/api/v1/export-all`, `/api/internal/catalog-dump`, `/backup/source.zip`, `/wp-admin`, `/.env`) into harmless fictional decoy responses (`/honey/*`) for 24 hours, logging all events to `/var/log/snugpaint/security.log`.
  - Per-IP sliding-window rate limiting on `/api/*` and `/api/assets/*`, strict external-Referer hotlink blocking (`403`), zero production source maps (`sourcemap: false`, `console`/`debugger` stripped), and right-click/drag-save deterrence on blank artwork thumbnails and canvas.
- **Process Supervision & Log Retention:** Managed permanently by Linux `systemd` (`/etc/systemd/system/snugpaint.service`, `Restart=always`, `RestartSec=2`, `StartLimitIntervalSec=0`, enabled at boot). Logs write to `/var/log/snugpaint/server.log`, `/var/log/snugpaint/error.log`, and `/var/log/snugpaint/illustrations.log` (per-batch & per-new-drawing SEO import log), rotated daily (or at `10 MB`) with **7-day privacy-compliant retention** via `/etc/logrotate.d/snugpaint` (`compress`, `copytruncate`).
- **Content Pipeline (Server-Side Only, Zero Public Admin):**
  - `import_curated.py`: processes `/root/data/curated/<category>/*` via `app/processor.py` (adaptive black-on-transparent line-art normalization + WebP thumbs + SHA-256), enforces **global SHA-256 & slug uniqueness** across all 14 categories, auto-generates per-page & per-category SEO (`seoTitle`, `seoDescription`, `seoKeywords`, `seoAlt`, `ImageObject` + `BreadcrumbList` JSON-LD, Open Graph, Twitter Cards, and dynamic `/sitemap.xml` entries), and logs every import & newly added page URL to `/var/log/snugpaint/illustrations.log`.
  - `generate_cf_flux.py`: free multi-account Cloudflare Workers AI (`@cf/black-forest-labs/flux-2-klein-4b`) batch generator.
  - `app/watcher.py`: background watchdog on `data/inbox/`.

## 4. Android App (`android/`)
- Zero-dependency native Android WebView wrapper (`MainActivity.java`, `uk.faleiro.snugpaint`, display name `SnugPaint`, ~265 KB signed APK & Play Store AAB) built via `/root/android/build-apk.sh` using persistent keystore `/root/secrets/snugpaint-release.keystore`.
- Exposes `window.SnugPaintNative` (`@JavascriptInterface`, preserved in `proguard-rules.pro`) for 100% native **Gallery PNG Saving** (`MediaStore.Images.Media` → `Pictures/SnugPaint/` via Scoped Storage on Android 10–16 with zero runtime storage permission dialogs, plus `WRITE_EXTERNAL_STORAGE` `maxSdkVersion="28"` for Android 7–9) and native **Android System Print Dialog** (`PrintManager`). Also enables `setMediaPlaybackRequiresUserGesture(false)` for Web Audio UI & drawing sounds.

## 5. Automated Testing & QA
- **Backend:** `pytest` (`backend/tests/test_api.py`, isolated temp data dir).
- **Frontend Unit:** `vitest` (`frontend/src/engine/floodFill.test.ts`).
- **E2E & Cross-Resolution:** Playwright (`frontend/e2e/app.spec.ts`) across 5 viewports (mobile portrait/landscape, tablet portrait/landscape, desktop) testing parent cookie modal, production legal modal, 8 categories, SEO URLs, Rainbow Colour Picker, Paint Bucket drag-vs-tap, active stylus, coloured thumbnails, Refresh centered alert, and offline reload.
