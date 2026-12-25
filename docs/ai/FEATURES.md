# Feature Specification (Ages 3–7)

**Status:** `CONFIRMED` (v1 core scope locked in; awaiting inspiration PDF for visual style & sample drawings)  
**Last Updated:** 2026-12-25

## 1. Colouring Tools (Confirmed v1 Core)
- **Paint Bucket (Tap-to-Fill):** Essential for 3–5 year olds; tap inside any enclosed region to fill cleanly without crossing black outlines.
- **Crayon:** Textured, slightly grainy stroke.
- **Marker / Felt-Tip:** Smooth, bold, vibrant colours.
- **Paintbrush:** Soft edges, responds to stylus pressure when available.
- **Magic / Rainbow Brush:** Fun cycling rainbow colour stroke (huge hit with ages 3–7).
- **Eraser:** Multiple sizes; erases only the child's colouring—never the black line art.
- **Brush Size Picker:** 3–4 big visual dots (Small, Medium, Large, Giant) instead of text/sliders.
- **Colour Palette:** Big, high-contrast circular swatches (12–18 kid-friendly colours) with large touch targets (≥ 48×48px, ideally 56–64px).

## 2. Kid-Safe Canvas Controls (Ages 3–7 UX)
- **Undo & Redo:** Big, obvious curved arrows (multi-step history, e.g. 20–30 steps).
- **Clear / Reset Page:** Protected by a simple visual confirmation modal AND **undoable** (pushes to the undo stack so accidental clears are 1-tap recoverable).
- **Responsive Tool Layout:** Tool & colour rails dock along the **bottom in portrait** (phones/upright tablets) and along the **sides in landscape** (tablets/desktops), respecting notches and safe-area insets.
- **Colour Reference "Peek" Toggle (Inspired by PDFs):** Optional collapsible miniature coloured example card in the corner (when a drawing has a reference preview) so kids can peek for colour ideas or hide it for full canvas space.
- **Zoom & Pan (Kid-Friendly):** Two-finger pinch-to-zoom & pan (locked out while single-finger/stylus is drawing) plus simple `+` / `−` / `Reset View` buttons for colouring small details (flowers, stars, cobblestones).
- **Auto-Save:** Automatically saves current page progress to IndexedDB after every stroke so closing the tab/browser never loses a child's drawing.
- **Export / Save PNG:** Simple icon to download finished colouring page as PNG.
- **Deferred / Future Optional Extras:** Stickers/stamps, stay-inside-the-lines mode, sound effects, full "My Gallery" history (only add if requested later).

## 3. Gallery & Content Management (Confirmed)
- **Book-Shelf / Category Browsing (Inspired by PDFs):** Big vibrant **Colouring Book** cover cards (e.g., *Animals*, *Vehicles & Toys*, *Magic & Castles*, *Nature*) that open into large visual page cards — no reading required.
- **Offline Badge / Sync Status:** Subtle icon showing synced / downloading new pages / offline mode (never scary error popups for kids).
- **Dual Upload Workflow:**
  1. **Password-protected `/admin` web page** to upload PNG/SVG/PDF colouring sheets, optional coloured reference previews, and organize into books/categories.
  2. **Server folder watcher** (`data/inbox/`) to auto-import dropped files.

## 4. Legal, Privacy & Parent Info (Required)
- Accessible from a clean, subtle **Parent / Legal** link on the Home screen (never interrupting kids on the drawing canvas):
  - **Privacy Policy & Children's Privacy Notice** (zero personal data, zero ads/trackers/cookies, UK Children's Code / GDPR / COPPA aligned).
  - **Terms & Conditions & Limitation of Liability** ("as-is" free app, parental supervision, local-storage disclaimer, copyright/content notice).
  - **Data Collection & Local Storage Disclosure** (transparent table of what stays on-device in IndexedDB vs. what touches the server).

## 4. Testing Matrix (Production Readiness)
| Category | Viewports / Conditions |
| :--- | :--- |
| Phones | 360×640, 390×844 (portrait & landscape) |
| Tablets | 768×1024 (iPad Mini/Air), 1024×1366 (iPad Pro), 800×1280 (Android Tab) |
| Laptops / Desktops | 1280×720, 1440×900, 1920×1080 |
| Input Modes | Finger touch, Active stylus (pen + palm rejection), Mouse |
| Network Modes | Online first load, Offline reload, Offline -> Online incremental sync |
