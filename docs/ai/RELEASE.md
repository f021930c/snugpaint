# Release, Versioning & Google Play Store Signing Guide

**App Name:** SnugPaint (`uk.faleiro.snugpaint`)  
**Current Version:** `0.0.3`  
**Last Updated:** 2026-12-25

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
