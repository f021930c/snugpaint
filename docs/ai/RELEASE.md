# Release, Versioning & Google Play Store Signing Guide

**App Name:** SnugPaint (`uk.faleiro.snugpaint`)  
**GitHub Repository:** `https://github.com/f021930c/snugpaint` (Public)  
**Current Version:** `0.0.32` (GitHub Release `v0.0.32` — **543 globally unique drawings across 20 balanced categories** including 6 brand-new loving & educational categories [`Kindness & Feelings`, `Family & Home`, `Around the World`, `Science & Discovery`, `Healthy Habits`, `Bedtime & Dreams`], GTmetrix `8.80 MB → ~300 KB` initial-load fix, 6 broken drawings audited & fixed, 1px outline gap-closer in `processor.py` + watertight flood-fill walls `alphaThreshold=68`, `4.5×` zoom with generous `clampPan` breathing room, permanent daily `00:35 UTC` Cloudflare Workers AI `systemd` timer with smallest-category-first balancing & BFS topology quality gate, signed `SnugPaint-0.0.32.apk` & `.aab`)  
**Last Updated:** 2026-12-26

## Locked Identity (NEVER Change in Future Updates)
- **App & APK Display Name:** `SnugPaint`
- **Android Package ID:** `uk.faleiro.snugpaint`
- **Persistent Signing Keystore:** `/root/secrets/snugpaint-release.keystore` (alias `snugpaint`, gitignored — back up offline!)
- **SHA-256 Fingerprint:** `9E:67:56:54:5D:10:B3:E9:4D:38:ED:F5:47:36:5D:FC:A8:31:2F:41:C6:75:7A:39:D5:AE:25:55:CB:D2:A2:2F` (already published in `/root/data/assetlinks.json` → `/.well-known/assetlinks.json`)
- **Build Signed APK / Play Store AAB:** Run `/root/android/build-apk.sh` (reuses the exact same keystore, package ID, and `VERSION` automatically).

## 1. Minimal Semantic Versioning (GitHub)
- Start at `0.0.1` (`VERSION` file, `frontend/package.json`, and GitHub tag `v0.0.1`).
- **One-Command Easy Update:** Run `./release.sh "Short update note"` to automatically bump the patch version (`0.0.2` → `0.0.3`), run all frontend & backend tests + production build, create an annotated git tag, and push `main` + tags to GitHub.
- **Increment as little as possible:** bump only the patch digit (`0.0.1` → `0.0.2` → `0.0.3`) for fixes and small updates.
- Never jump minor (`0.1.0`) or major (`1.0.0`) versions unless the user explicitly approves a milestone release.
- Always create an **annotated git tag** (`git tag -a v0.0.X -m "Release v0.0.X"`) so every release has a clean signature/audit trail on GitHub.

## 2. Keeping Signatures Safe for Google Play Store (TWA / Android)
When packaging `https://colouring.faleiro.uk` for Google Play Store using **Bubblewrap (Trusted Web Activity / TWA)**:
- **Persistent Signing Keystore:** Generate ONE Android upload keystore (e.g., `/root/secrets/play-upload.keystore`, gitignored) and back it up securely offline (Google Play requires the exact same signing key / Play App Signing enrollment for every future app update).
- **Never Commit Private Keys:** `*.keystore`, `*.jks`, and `secrets/` are strictly in `.gitignore`.
- **Digital Asset Links (`/.well-known/assetlinks.json`):**
  - Already wired in `backend/app/main.py`!
  - Once Google Play App Signing gives you the production **SHA-256 certificate fingerprint**, save it in `/root/data/assetlinks.json` so the Play Store Android app opens `https://colouring.faleiro.uk` full-screen with no browser URL bar.
- **Play Store Version Codes:** Keep Android `versionCode` incrementing by `+1` (`1`, `2`, `3`...) in lockstep with `0.0.1`, `0.0.2`, `0.0.3` (`versionName`).
