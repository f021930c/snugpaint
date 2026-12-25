# AGENTS.md — SnugPaint Kids Colouring App (`colouring.faleiro.uk`)

> **Token-Saving Index:** Read this file first. Only read the specific `docs/ai/*.md` file(s) needed for your current task instead of scanning the entire codebase.

## Project Summary
- **App Name:** **SnugPaint** (unique, web-verified original name; Android package ID: `uk.faleiro.snugpaint`).
- **Goal:** Ad-free, cost-free, SEO-friendly, production-ready colouring app for children aged **3–7**.
- **Hosting:** `https://colouring.faleiro.uk` mapped to `http://10.10.10.221:8080`.
- **Core Requirements:**
  - **Offline-first:** Works without internet using cached/downloaded drawings; automatically fetches new drawings from `colouring.faleiro.uk` when online.
  - **Input:** Responsive across all screen sizes & resolutions; supports **finger touch** and **smart active stylus** (with palm rejection, pressure/tilt where supported).
  - **Kid-friendly UX (ages 3–7):** Large touch targets, simple iconography, zero ads/paywalls/external links, full colouring toolset (brushes, crayons, markers, flood-fill bucket, stamps/stickers optional, eraser, undo/redo, clear, save/gallery).
  - **Content Pipeline:** User will upload a PDF for inspiration; server will host colouring pages and sync updates to clients.
  - **Quality:** Production-ready with automated cross-resolution / cross-device testing (Playwright / AI visual & functional verification).

## AI Documentation Map (`docs/ai/`)
- `docs/ai/CONTEXT.md` — Requirements, hosting/network details, environment info, and open questions.
- `docs/ai/ARCHITECTURE.md` — Tech stack, offline sync design, canvas engine, and server architecture.
- `docs/ai/FEATURES.md` — Feature specifications, kid UX guidelines, and testing matrix.
- `docs/ai/DECISIONS.md` — Settled decisions (ADR log). Never re-ask settled decisions.
- `docs/ai/PROJECT_MAP.md` — Compact file tree & module responsibilities (read before exploring files).
- `docs/ai/RELEASE.md` — Minimal versioning (`0.0.1` → `0.0.2`), GitHub tags, and Google Play Store signing/TWA rules.
- `docs/ai/CHANGELOG.md` — Brief chronological log of updates.

## Mandatory Auto-Update Rules (Always Active)
1. **Auto-sync docs on every change:** Whenever you modify code, add/remove files, change dependencies, update config/endpoints, make an architectural decision, or run test suites, you **MUST** update the corresponding file(s) in `docs/ai/` and append a concise entry to `docs/ai/CHANGELOG.md` **before completing your turn**. Never wait for the user to remind you.
2. **Keep files lean (save tokens):** Use bullet points, tables, and short factual entries. Do not duplicate content across files—link to the canonical file instead.
3. **Update `PROJECT_MAP.md` immediately** whenever files or directories are created, renamed, or deleted.
4. **Record settled choices in `DECISIONS.md`** as soon as the user confirms a tech stack, UX, or architectural choice.
5. **Respect `STATUS` tags:** Items marked `PROPOSED` are not final until the user confirms them; once confirmed, flip to `CONFIRMED` and log in `DECISIONS.md`.
6. **Minimal Versioning & Signatures:** Increment versions minimally (`0.0.1` → `0.0.2` → `0.0.3`) in `VERSION` & `frontend/package.json` with annotated git tags; never commit private Play Store keystores (`*.keystore`, `*.jks`, `secrets/`).
7. **Strict Artwork Uniqueness (Never Repeat Across Categories):** Every colouring illustration must be 100% unique and belong to **one category only** — never duplicate, reuse, or place the same or similar drawing in multiple categories (`import_curated.py` enforces SHA-256 & slug deduplication globally).
