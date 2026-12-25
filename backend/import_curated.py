"""
Imports clean, studio-quality curated colouring illustrations from /root/data/curated/<category>/*.png|jpg
into SnugPaint's immutable asset store and atomic data/catalog.json.
Enforces strict global SHA-256 & slug uniqueness so every drawing belongs to ONE category only.
"""
from datetime import datetime, timezone
from pathlib import Path

from app.catalog import load_catalog, save_catalog, slugify
from app.config import ASSETS_DIR, DATA_DIR
from app.processor import process_line_art_bytes

CURATED_DIR = DATA_DIR / "curated"

CATEGORY_META = {
    "animals": ("Animals", "#16A34A", "🐾", 1),
    "fantasy-magic": ("Fantasy & Magic", "#9333EA", "🦄", 2),
    "vehicles-transport": ("Vehicles & Transport", "#EF4444", "🚂", 3),
    "nature-places": ("Nature & Places", "#10B981", "🌈", 4),
    "under-the-sea": ("Under the Sea", "#0284C7", "🐳", 5),
    "space-robots": ("Space & Robots", "#3B82F6", "🚀", 6),
    "food-treats": ("Food & Treats", "#F43F5E", "🧁", 7),
    "toys-music": ("Toys & Music", "#F59E0B", "🧸", 8),
    "cartoons-superheroes": ("Cartoons & Superheroes", "#E11D48", "🦸", 9),
    "holidays-parties": ("Holidays & Parties", "#D946EF", "🎉", 10),
    "sports-games": ("Sports & Games", "#0EA5E9", "⚽", 11),
    "abc-numbers": ("ABC & Numbers", "#6366F1", "🔤", 12),
    "community-helpers": ("Community Helpers", "#EA580C", "👩‍🚒", 13),
    "clothes-accessories": ("Clothes & Style", "#EC4899", "👟", 14),
}


def clean_and_import() -> tuple[int, int]:
    prev_cat = load_catalog()
    next_version = int(prev_cat.get("catalogVersion", 1)) + 1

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
        "catalogVersion": next_version,
        "updatedAt": now,
        "books": books,
        "pages": pages,
    }
    save_catalog(catalog)
    return len(books), len(pages)


if __name__ == "__main__":
    b_count, p_count = clean_and_import()
    print(f"Imported {p_count} unique studio-quality drawings across {b_count} categories!")
