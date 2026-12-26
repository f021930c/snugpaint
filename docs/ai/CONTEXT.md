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

## Queued Artwork Fixes & Generation Preferences
- **Do NOT generate new `animals` drawings for now** (already has 81 unique drawings — wait until user explicitly asks). Focus all scheduled & Cloudflare batches strictly on non-animal categories, keeping category counts balanced close to each other (`build_balanced_queue()` in `backend/generate_cf_flux.py`).
- **20 Total Categories (including 6 new loving & educational categories added 2026-12-26):** `kindness-feelings`, `family-love`, `world-cultures`, `science-discovery`, `healthy-habits`, `bedtime-dreams` alongside the original 14.
- **Permanent Server Background Daily Job:** `snugpaint-cf-daily.timer` + `snugpaint-cf-daily.service` (`systemd`, runs daily at `00:35 UTC` right after Cloudflare's midnight Neuron reset, `Persistent=true`, logs to `/var/log/snugpaint/illustrations.log`, consumes daily free Neurons across both accounts in `/root/secrets/cloudflare_accounts.json` with automatic quality validation and `import_curated.py` SEO/sitemap update).
- **Closed-Outline & No-Small-Boxes Enforcement (2026-12-26):** `backend/app/processor.py` (`normalize_line_art`) applies a 1px morphological closing (`MaxFilter(3)` → `MinFilter(3)`) on the alpha ink wall of every drawing to automatically seal hairline outline gaps so paint-bucket flood-fill never spills; `backend/generate_cf_flux.py` enforces strict closed-outline / zero-small-box prompts and a BFS topology quality gate (`usable >= 5`, `tiny_boxes <= 85`), with the 13 worst existing tiny-box drawings queued in `REPAIRS` to auto-regenerate at the `00:35 UTC` Neuron reset.
- *(Artwork audit & fixes completed 2026-12-26: scanned all 297 curated drawings visually & programmatically; fixed & visually verified `animals/happy-barn-house.jpg` [pre-coloured red], `food-treats/happy-watermelon-slice.jpg`, `space-robots/happy-astronaut-moon.jpg`, `vehicles-transport/happy-rowboat-ducks.jpg`, and `toys-music/happy-xylophone-mallets.jpg`, plus earlier `nature-places/cosy-treehouse-ladder.jpg` & `vehicles-transport/happy-helicopter-sky.jpg`.)*
