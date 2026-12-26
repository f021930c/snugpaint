# Project Context

**Status:** Discovery & Tech Discussion (no app code written yet)  
**Status:** Production v1 Built, Verified & Running on Port `8080` (`https://colouring.faleiro.uk`)  
**Last Updated:** 2026-12-25

## Vision & Constraints
- **Brand Name:** **TintaBop** (`uk.faleiro.tintabop` for future Google Play Store TWA) — unique name checked against web/app stores to avoid copyright/trademark conflicts, paired with SEO metadata (`robots.txt`, `sitemap.xml`, Open Graph, JSON-LD `WebApplication`).
- **Brand Name:** **SnugPaint** (`uk.faleiro.snugpaint` for future Google Play Store TWA) — unique name checked against web/app stores to avoid copyright/trademark conflicts, paired with SEO metadata (`robots.txt`, `sitemap.xml`, Open Graph, JSON-LD `WebApplication`).
- **Product:** Kids Colouring App for ages **3 to 7**.
- **Monetization:** 100% **ad-free** and **cost-free** (no trackers, no popups, no in-app purchases, no accidental external links).
- **Input Support:** Must work smoothly with both **finger touch** and **smart active stylus** (Apple Pencil, S-Pen, USI, Surface Pen, etc.) via Pointer Events API (`pointerType`, `pressure`, palm rejection).
- **Responsiveness:** Must adapt cleanly to all screen sizes and resolutions (phones, small/large tablets in portrait & landscape, Chromebooks, desktops) and be tested across all breakpoints.
- **Offline-First + Auto-Sync:**
  - App shell and already-downloaded colouring sheets work completely offline.
  - When internet is available, the app checks `colouring.faleiro.uk` for newly uploaded colouring sheets and downloads them locally for offline use.
- **Content Source:** User will upload a PDF for inspiration/reference for the colouring pages and style.

## Hosting & Server Environment
- **Domain:** `http://colouring.faleiro.uk` (HTTPS recommended for PWA / Service Worker support).
- **Domain:** `https://colouring.faleiro.uk` (HTTPS confirmed active via reverse proxy/Cloudflare).
- **Origin / Local IP:** `http://10.10.10.221:8080`
- **Workspace Root:** `/root`
- **Currently Installed Runtimes:** Python `3.14.4` (Node.js, npm, git, Docker are not yet installed in this container).
- **Currently Installed Runtimes:** Python `3.14.4` (Node.js will be installed for building the React/Vite PWA and running Playwright tests).

## Open Questions for Discussion
1. **HTTPS / SSL:** Is `colouring.faleiro.uk` fronted by a reverse proxy (Cloudflare Tunnel, Nginx, Caddy, Traefik) with HTTPS? *(Service Workers / offline PWA require HTTPS on non-localhost domains.)*
2. **Tech Stack Confirmation:** Approve proposed PWA + Python FastAPI (or Node.js) stack in `ARCHITECTURE.md`.
3. **Upload / Admin Workflow:** How does the user want to add new colouring sheets? (e.g., password-protected web admin upload page, dropping PNG/SVG/PDF files into a server folder, or both?)
4. **Artwork Format:** Line-art PNG/WebP, SVG, or PDF-to-line-art conversion?
5. **Kid Features Scope:** Confirm the exact toolset (crayon, marker, paintbrush, paint bucket fill, magic rainbow, glitter, stickers/stamps, eraser, undo/redo, audio feedback, save artwork).
## Remaining Items Before Build
1. **Inspiration PDFs Reviewed:** Downloaded to `/root/inspiration/` (`queens-colouring-book.pdf`, `toys-colouring-book.pdf`, `villages-colouring-book.pdf`, `wizards-colouring-book.pdf` — ReadingNova books, personal-use only, NOT to be redistributed). Key inspiration takeaways captured in `FEATURES.md` & `ARCHITECTURE.md`:
   - **Book-shelf style home screen** (vibrant illustrated book covers -> pages inside).
   - **Optional "Colour Reference / Peek" thumbnail** on each colouring page (inspired by the top-left coloured example on every page).
   - **Wide detail range:** From bold, simple shapes (great for ages 3–4) to detailed scenes with tiny stars/flowers/cobblestones (great for ages 5–7) -> makes easy **Zoom In/Out/Reset** controls + pinch-to-zoom essential.
   - **Adaptive line-art normalization** on ingestion so both bold black and light pencil-grey outlines become crisp transparent-background black overlays that don't leak during flood-fill.
2. **Starter Content:** Bundle 100% original, copyright-free starter colouring books; let the user upload their own personal PDFs/PNGs/SVGs privately via `/admin` or `data/inbox/`.
3. **Admin Password:** Set via environment variable (`ADMIN_PASSWORD`) on the server for `/admin`.

## Queued Artwork Fixes (For Next Scheduled Batch)
- *(None currently queued — `nature-places/cosy-treehouse-ladder.jpg` fixed and visually verified on 2026-12-26.)*
