"""
Imports clean, studio-quality curated colouring illustrations from /root/data/curated/<category>/*.png
into SnugPaint's immutable asset store and atomic data/catalog.json.
Removes all old repetitive geometric drawings cleanly.
"""
from datetime import datetime, timezone
from pathlib import Path

from app.catalog import save_catalog, slugify
from app.config import ASSETS_DIR, DATA_DIR
from app.processor import process_line_art_bytes

CURATED_DIR = DATA_DIR / "curated"

CATEGORY_META = {
    "farm-animals": ("Farm Animals", "#16A34A", "🐮", 1),
    "puppies": ("Puppies", "#F59E0B", "🐶", 2),
    "kittens": ("Kittens", "#FF8C42", "🐱", 3),
    "dinosaurs": ("Dinosaurs", "#22C55E", "🦕", 4),
    "ocean-friends": ("Ocean Friends", "#0284C7", "🐳", 5),
    "space-rockets": ("Space & Rockets", "#3B82F6", "🚀", 6),
    "magic-castles": ("Magic Castles", "#9333EA", "🏰", 7),
    "vehicles-trains": ("Vehicles & Trains", "#EF4444", "🚂", 8),
    "unicorns-fairies": ("Unicorns & Fairies", "#EC4899", "🦄", 9),
}


def clean_and_import() -> tuple[int, int]:
    # Wipe old repetitive geometric assets
    for f in ASSETS_DIR.glob("*"):
        if f.is_file():
            f.unlink()

    books = []
    pages = []
    seen_hashes = set()
    seen_page_ids = set()
    now = datetime.now(timezone.utc).isoformat()

    if not CURATED_DIR.exists():
        raise RuntimeError(f"Curated directory not found: {CURATED_DIR}")

    for cat_dir in sorted(p for p in CURATED_DIR.iterdir() if p.is_dir()):
        cat_id = slugify(cat_dir.name)
        title, color, emoji, order = CATEGORY_META.get(
            cat_id,
            (cat_dir.name.replace("-", " ").title(), "#FF7A59", "🎨", 50),
        )

        img_files = sorted(
            f for f in cat_dir.iterdir() if f.is_file() and f.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"}
        )
        if not img_files:
            continue

        cover_url = None
        cover_sha = None
        cat_count = 0

        for img_path in img_files:
            raw = img_path.read_bytes()
            assets = process_line_art_bytes(raw)
            page_id = slugify(img_path.stem)

            # Enforce strict global uniqueness: never repeat an image or slug across categories!
            if assets["lineArtSha256"] in seen_hashes or page_id in seen_page_ids:
                continue
            seen_hashes.add(assets["lineArtSha256"])
            seen_page_ids.add(page_id)

            if cover_url is None:
                cover_url = assets["thumbUrl"]
                cover_sha = assets["thumbSha256"]

            page_title = img_path.stem.replace("-", " ").replace("_", " ").title()
            pages.append({
                "id": page_id,
                "bookId": cat_id,
                "title": page_title,
                "ageBand": "3-7",
                "version": 1,
                "withdrawn": False,
                "createdAt": now,
                "updatedAt": now,
                **assets,
            })
            cat_count += 1

        if cat_count == 0:
            continue

        books.append({
            "id": cat_id,
            "title": title,
            "color": color,
            "emoji": emoji,
            "coverUrl": cover_url,
            "coverSha256": cover_sha,
            "order": order,
        })

    books.sort(key=lambda b: b["order"])
    catalog = {
        "schemaVersion": 1,
        "catalogVersion": 5,
        "updatedAt": now,
        "books": books,
        "pages": pages,
    }
    save_catalog(catalog)
    return len(books), len(pages)


if __name__ == "__main__":
    b_count, p_count = clean_and_import()
    print(f"Imported {p_count} unique studio-quality drawings across {b_count} categories!")
