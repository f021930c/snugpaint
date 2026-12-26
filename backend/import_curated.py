"""
Imports clean, studio-quality curated colouring illustrations from /root/data/curated/<category>/*.png|jpg
into SnugPaint's immutable asset store and atomic data/catalog.json.
Enforces strict global SHA-256 & slug uniqueness so every drawing belongs to ONE category only,
generates rich per-page & per-category SEO metadata, and logs every import/new-drawing event
to /var/log/snugpaint/illustrations.log (rotated via /etc/logrotate.d/snugpaint).
"""
from datetime import datetime, timezone
from pathlib import Path

from app.catalog import load_catalog, save_catalog, slugify
from app.config import ASSETS_DIR, DATA_DIR
from app.processor import process_line_art_bytes

CURATED_DIR = DATA_DIR / "curated"
SITE_ORIGIN = "https://colouring.faleiro.uk"
ILLUSTRATIONS_LOG = Path("/var/log/snugpaint/illustrations.log")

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
    "kindness-feelings": ("Kindness & Feelings", "#BE185D", "💖", 15),
    "family-love": ("Family & Home", "#B45309", "🏡", 16),
    "world-cultures": ("Around the World", "#0F766E", "🌍", 17),
    "science-discovery": ("Science & Discovery", "#4338CA", "🔬", 18),
    "healthy-habits": ("Healthy Habits", "#047857", "🪥", 19),
    "bedtime-dreams": ("Bedtime & Dreams", "#4F46E5", "🌙", 20),
}


def build_page_seo(page_title: str, cat_title: str) -> dict[str, str]:
    cat_lower = cat_title.lower()
    title_lower = page_title.lower()
    return {
        "seoTitle": f"{page_title} — Free {cat_title} Colouring Page for Kids | SnugPaint",
        "seoDescription": (
            f"Colour {page_title} online for free or print at home! Clean, ad-free {cat_lower} "
            f"colouring page designed for ages 3 and up on SnugPaint with finger touch, "
            "active stylus, and offline play."
        ),
        "seoKeywords": (
            f"{title_lower} colouring page, {title_lower} coloring sheet, "
            f"free {cat_lower} colouring pages, colouring ages 3+, "
            "printable colouring page, ad-free colouring app, SnugPaint"
        ),
        "seoAlt": f"{page_title} — free printable {cat_lower} colouring page for ages 3 and up",
    }


def build_category_seo(cat_title: str, page_count: int) -> dict[str, str]:
    cat_lower = cat_title.lower()
    return {
        "seoTitle": f"{cat_title} Colouring Pages ({page_count} Free Drawings) | SnugPaint",
        "seoDescription": (
            f"Explore {page_count} free, ad-free {cat_lower} colouring pages for ages 3 and up on SnugPaint. "
            "Works offline on phones, tablets, and Android with finger touch, active stylus, and instant printing."
        ),
    }


def append_illustration_log(lines: list[str]) -> None:
    try:
        ILLUSTRATIONS_LOG.parent.mkdir(parents=True, exist_ok=True)
        with ILLUSTRATIONS_LOG.open("a", encoding="utf-8") as fh:
            for line in lines:
                fh.write(line + "\n")
    except OSError:
        pass


def clean_and_import() -> tuple[int, int]:
    prev_cat = load_catalog()
    prev_page_ids = {p.get("id") for p in prev_cat.get("pages", []) if p.get("id")}
    next_version = int(prev_cat.get("catalogVersion", 1)) + 1

    for f in ASSETS_DIR.glob("*"):
        if f.is_file():
            f.unlink()

    books = []
    pages = []
    newly_added = []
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
            seo = build_page_seo(page_title, title)
            page_record = {
                "id": page_id,
                "bookId": cat_id,
                "title": page_title,
                "ageBand": "3+",
                "version": 1,
                "withdrawn": False,
                "createdAt": now,
                "updatedAt": now,
                **seo,
                **assets,
            }
            pages.append(page_record)
            if page_id not in prev_page_ids:
                newly_added.append((cat_id, page_id, seo["seoTitle"]))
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
            **build_category_seo(title, cat_count),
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

    log_lines = [
        f"[{now}] IMPORT catalogVersion={next_version} categories={len(books)} total_drawings={len(pages)} newly_added={len(newly_added)}"
    ]
    for cat_id, page_id, seo_title in newly_added:
        log_lines.append(
            f"[{now}] NEW_PAGE url={SITE_ORIGIN}/category/{cat_id}/{page_id} seoTitle=\"{seo_title}\""
        )
    append_illustration_log(log_lines)

    return len(books), len(pages)


if __name__ == "__main__":
    b_count, p_count = clean_and_import()
    print(f"Imported {p_count} unique studio-quality drawings across {b_count} categories!")
