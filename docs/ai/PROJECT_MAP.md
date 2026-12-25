# Project Map

> Auto-updated whenever files or folders are added, moved, or deleted. Read this before scanning the workspace.

```text
/root/
├── .gitignore                          # Excludes home dotfiles, secrets/keystores, inspiration PDFs, build caches
├── VERSION                             # Minimal semantic version (0.0.1 -> 0.0.2 -> ...)
├── release.sh                          # One-command tested patch release + git tag + GitHub push
├── AGENTS.md                           # Always-on AI instructions, project summary, and auto-update rules
├── start-server.sh                     # Launches FastAPI + Uvicorn production server on 0.0.0.0:8080
├── inspiration/                        # User-provided reference PDFs (local only, never served publicly)
│   ├── queens-colouring-book.pdf
│   ├── toys-colouring-book.pdf
│   ├── villages-colouring-book.pdf
│   └── wizards-colouring-book.pdf
├── data/                               # Server runtime storage (auto-created)
│   ├── catalog.json                    # Atomic versioned catalog with SHA-256 hashes
│   ├── assets/                         # Content-hashed immutable line-art PNGs, thumbnails, covers, references
│   ├── inbox/                          # Watched folder: drop PNG/JPG/WebP/PDF here to auto-import
│   └── processed/                      # Processed inbox files archived here
├── backend/                            # Python 3.14 FastAPI server (port 8080)
│   ├── app/
│   │   ├── main.py                     # FastAPI routes, CSP/security headers, SPA & immutable asset serving
│   │   ├── config.py                   # Paths, ADMIN_PASSWORD, limits, allowed extensions
│   │   ├── processor.py                # Adaptive line-art normalization (PNG/PDF) + SHA-256 hashing
│   │   ├── catalog.py                  # Atomic catalog.json management & soft-withdraw
│   │   ├── watcher.py                  # Background data/inbox/ watchdog importer
│   │   └── auth.py                     # HMAC-signed admin session cookie + rate limiting
│   ├── seed_starter_books.py           # Generates 4 original copyright-free starter books (12 pages)
│   └── tests/
│       └── test_api.py                 # Backend pytest suite (isolated temp data dir)
├── frontend/                           # Lightweight React + TypeScript + Vite + Tailwind Offline PWA
│   ├── index.html
│   ├── vite.config.ts                  # Vite + Tailwind v4 + Workbox PWA (next-launch SW updates)
│   ├── playwright.config.ts            # Cross-resolution Playwright test config
│   ├── public/
│   │   ├── icon.svg
│   │   ├── robots.txt                  # SEO crawl rules (blocks /admin)
│   │   └── sitemap.xml                 # Search engine sitemap for colouring.faleiro.uk
│   ├── src/
│   │   ├── main.tsx                    # Entry point + SW registration
│   │   ├── App.tsx                     # Root state, offline-first boot, sync triggers, routing
│   │   ├── types.ts                    # Shared TypeScript interfaces
│   │   ├── storage/
│   │   │   ├── db.ts                   # Atomic IndexedDB wrapper (books, pages, assets, drawings)
│   │   │   └── sync.ts                 # SHA-256 verified incremental catalog sync
│   │   ├── engine/
│   │   │   ├── palette.ts              # Kid-friendly 15-colour palette & brush sizes
│   │   │   ├── floodFill.ts            # Fast scanline flood-fill with 1px anti-alias dilation
│   │   │   ├── floodFill.test.ts       # Vitest unit tests for flood-fill
│   │   │   └── canvasEngine.ts         # Decoupled Canvas 2D engine (6 tools, undo/redo, PNG export)
│   │   ├── hooks/
│   │   │   └── useOfflineImage.ts      # Offline-first IndexedDB blob URL hook
│   │   └── components/
│   │       ├── HomeView.tsx            # Colouring Book shelf, page gallery, sync badge, parent footer
│   │       ├── ColouringWorkspace.tsx  # Responsive portrait/landscape studio, stylus/palm rejection, Peek card
│   │       ├── LegalModal.tsx          # Privacy/Kids Safety, Terms/Liability, Data Collection Disclosure
│   │       └── AdminPage.tsx           # Password-protected /admin uploader & inbox scanner
│   └── e2e/
│       └── app.spec.ts                 # Playwright cross-resolution, stylus, legal & offline tests
└── docs/
    └── ai/
        ├── CONTEXT.md                  # Requirements, server info, environment, and inspiration notes
        ├── ARCHITECTURE.md             # Tech stack, canvas engine, offline sync, and testing strategy
        ├── FEATURES.md                 # Kid-friendly (3–7) toolset, UX specs, legal, and test matrix
        ├── DECISIONS.md                # Settled ADR log (ADR-001 to ADR-012)
        ├── PROJECT_MAP.md              # This file (compact workspace structure)
        ├── RELEASE.md                  # Minimal versioning (0.0.1) & Google Play Store TWA signing guide
        └── CHANGELOG.md                # Chronological log of project updates
```
