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
├── backend/                            # Python 3.14 FastAPI server (port 8080, zero public admin)
│   ├── app/
│   │   ├── main.py                     # FastAPI routes, per-page SEO injection, standalone /privacy, /terms, /cookies, /sitemap.xml
│   │   ├── security.py                 # AI-scraper decoy honeypot, rate limiting, hotlink blocking, security.log
│   │   ├── config.py                   # Paths, limits, allowed extensions
│   │   ├── processor.py                # Adaptive line-art normalization (PNG/PDF) + SHA-256 hashing
│   │   ├── catalog.py                  # Atomic catalog.json management & soft-withdraw
│   │   └── watcher.py                  # Background data/inbox/ watchdog importer
│   ├── generate_cf_flux.py             # Free Cloudflare Workers AI (FLUX.2-klein-4b) 30-category studio batch generator
│   ├── import_curated.py               # Imports studio illustrations from data/curated/<category>/*.jpg|png (global SHA-256 deduplication)
│   └── tests/
│       └── test_api.py                 # Backend pytest suite (isolated temp data dir)
├── android/                            # SnugPaint Android TWA / Play Store wrapper (uk.faleiro.snugpaint)
│   ├── twa-manifest.json               # Locked name 'SnugPaint', packageId, and SHA-256 fingerprint
│   └── build-apk.sh                    # Builds signed APK & Play Store AAB using persistent keystore
├── secrets/                            # Gitignored local-only signing keystore (snugpaint-release.keystore, keystore.env)
├── frontend/                           # Lightweight React + TypeScript + Vite + Tailwind Offline PWA
│   ├── index.html
│   ├── vite.config.ts                  # Vite + Tailwind v4 + Workbox PWA (next-launch SW updates)
│   ├── playwright.config.ts            # Cross-resolution Playwright test config
│   ├── public/
│   │   ├── audio/colours/*.mp3         # 17 precached offline UK London female (en-GB-SoniaNeural) colour voice clips (~248 KB total)
│   │   ├── fonts/fredoka.woff2         # Self-hosted Fredoka rounded variable font (30 KB, 100% offline)
│   │   ├── fonts/boogaloo.woff2        # Self-hosted Boogaloo display font for Refresh pill (10 KB, 100% offline)
│   │   ├── logo-wordmark.png           # Tightly-cropped transparent SnugPaint website header wordmark
│   │   ├── favicon.ico                 # Multi-res (16/32/48) transparent swirl emblem favicon
│   │   ├── favicon-32.png              # 32x32 transparent favicon
│   │   ├── favicon-16.png              # 16x16 transparent favicon
│   │   ├── apple-touch-icon.png        # 180x180 warm-cream Browser Save / iOS Add-to-Home-Screen icon
│   │   ├── icon-192.png                # 192x192 transparent swirl emblem PWA icon
│   │   ├── icon-512.png                # 512x512 transparent swirl emblem PWA icon
│   │   ├── icon-maskable-512.png       # 512x512 maskable warm-cream PWA Home Screen icon
│   │   ├── icon.svg
│   │   ├── robots.txt                  # SEO crawl rules (blocks /admin)
│   │   └── sitemap.xml                 # Search engine sitemap for colouring.faleiro.uk
│   ├── src/
│   │   ├── main.tsx                    # Entry point + SW registration + early install prompt capture
│   │   ├── global.d.ts                 # Typed SnugPaintNative Android bridge & PWA install event globals
│   │   ├── App.tsx                     # Root state, offline-first boot, React.lazy() code-splitting, routing
│   │   ├── types.ts                    # Shared TypeScript interfaces
│   │   ├── utils/
│   │   │   └── platform.ts             # Shared iOS / Android / native APK / standalone PWA detection
│   │   ├── storage/
│   │   │   ├── cacheBust.ts            # Auto-clears browser caches on version/redesign updates (preserves kids' drawings)
│   │   │   ├── backup.ts               # 100% offline .snugpaint single-file backup & safe-merge restore
│   │   │   ├── db.ts                   # Atomic IndexedDB wrapper (books, pages, assets, drawings)
│   │   │   └── sync.ts                 # SHA-256 verified incremental catalog sync
│   │   ├── engine/
│   │   │   ├── palette.ts              # Kid-friendly 15-colour palette & brush sizes
│   │   │   ├── stickers.ts             # 8 crisp Canvas 2D kid stickers/stamps (Star, Heart, Rainbow, Crown, Sun, Paw, Flower, Butterfly)
│   │   │   ├── sounds.ts               # Web Audio sounds (tool select, bucket splash, sticker stamp, celebration fanfare, star pop, drawing, Mac trash, printer, download)
│   │   │   ├── floodFill.ts            # Fast scanline flood-fill with 1px anti-alias dilation
│   │   │   ├── floodFill.test.ts       # Vitest unit tests for flood-fill
│   │   │   └── canvasEngine.ts         # Decoupled Canvas 2D engine (7 tools incl. Stickers, undo/redo, PNG export)
│   │   ├── hooks/
│   │   │   └── useOfflineImage.ts      # Offline-first IndexedDB blob URL hook
│   │   └── components/
│   │       ├── HomeView.tsx            # "My Art" Gallery shelf, 14-category shelf, wordmark logo, Sky Blue 3D Refresh + search
│   │       ├── SiteFooter.tsx          # Sky Blue 3D Website Footer, platform-aware Add to Home/Desktop/Android pills, iOS install modal
│   │       ├── ColouringWorkspace.tsx  # Sky-blue studio, 7 per-tool 3D animated tools + Sticker Picker, CelebrationBurst on Save, stylus/palm rejection
│   │       ├── CelebrationBurst.tsx    # "I'm Done!" confetti + 10 tappable floating smiley stars kids can pop + celebratory fanfare
│   │       ├── PopupChrome.tsx         # Shared child-friendly 3D Back/Undo/Redo buttons & unified popup header/ribbon chrome
│   │       ├── CuteToolIcons.tsx       # Custom animated SVG tool icons + selected-colour-matched click particles
│   │       ├── SnugPaintLoader.tsx     # Speed-optimized spinning swirl + rainbow wave Loading... + 60fps canvas sparkles
│   │       ├── RainbowColourPicker.tsx # Touch/stylus-friendly 2D HSV rainbow custom colour picker modal
│   │       ├── CookieConsentModal.tsx  # Animated parent-only Cookie & Offline Storage consent popup
│   │       ├── ParentGateModal.tsx     # Kid-proof Parent Gate (random addition sum + 2s press-and-hold)
│   │       ├── ParentsHubModal.tsx     # Sky Blue 3D Parents Hub (1-tap .snugpaint Backup/Restore, storage summary, Clear All Art)
│   │       └── LegalModal.tsx          # Production Privacy/Kids Safety, Terms/Liability, Cookies & Data Disclosure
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
