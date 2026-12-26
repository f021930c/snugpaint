import hashlib
import json
import re
import threading
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from .config import CATALOG_PATH

_lock = threading.RLock()
_cache_mtime_ns: Optional[int] = None
_cache_data: Optional[Dict[str, Any]] = None
_cache_etag: Optional[str] = None


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower().strip()).strip("-")
    return slug or f"item-{int(time.time())}"


def _empty_catalog() -> Dict[str, Any]:
    return {
        "schemaVersion": 1,
        "catalogVersion": 1,
        "updatedAt": _now_iso(),
        "books": [],
        "pages": [],
    }


def load_catalog() -> Dict[str, Any]:
    global _cache_mtime_ns, _cache_data, _cache_etag
    with _lock:
        if not CATALOG_PATH.exists():
            data = _empty_catalog()
            save_catalog(data)
            return data
        try:
            mtime_ns = CATALOG_PATH.stat().st_mtime_ns
            if _cache_data is not None and _cache_mtime_ns == mtime_ns:
                return _cache_data
            raw = CATALOG_PATH.read_text(encoding="utf-8")
            parsed = json.loads(raw)
            _cache_mtime_ns = mtime_ns
            _cache_data = parsed
            _cache_etag = f'"{hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]}"'
            return parsed
        except Exception:
            data = _empty_catalog()
            save_catalog(data)
            return data


def save_catalog(data: Dict[str, Any]) -> Dict[str, Any]:
    """Atomically write catalog.json so clients never see a half-written manifest."""
    global _cache_mtime_ns, _cache_data, _cache_etag
    with _lock:
        data["updatedAt"] = _now_iso()
        encoded = json.dumps(data, indent=2, ensure_ascii=False)
        tmp = CATALOG_PATH.with_suffix(".json.tmp")
        tmp.write_text(encoded, encoding="utf-8")
        tmp.replace(CATALOG_PATH)
        _cache_mtime_ns = CATALOG_PATH.stat().st_mtime_ns
        _cache_data = data
        _cache_etag = f'"{hashlib.sha256(encoded.encode("utf-8")).hexdigest()[:16]}"'
        return data


def catalog_etag(data: Dict[str, Any]) -> str:
    with _lock:
        if _cache_etag is not None and data is _cache_data:
            return _cache_etag
    raw = json.dumps(data, sort_keys=True).encode("utf-8")
    return f'"{hashlib.sha256(raw).hexdigest()[:16]}"'


def upsert_book(
    book_id: str,
    title: str,
    color: str = "#FF7A59",
    cover_url: Optional[str] = None,
    cover_sha256: Optional[str] = None,
    emoji: str = "🎨",
) -> Dict[str, Any]:
    with _lock:
        cat = load_catalog()
        existing = next((b for b in cat["books"] if b["id"] == book_id), None)
        if existing:
            existing["title"] = title or existing["title"]
            if color:
                existing["color"] = color
            if cover_url:
                existing["coverUrl"] = cover_url
                existing["coverSha256"] = cover_sha256
            if emoji:
                existing["emoji"] = emoji
            book = existing
        else:
            book = {
                "id": book_id,
                "title": title,
                "color": color,
                "emoji": emoji,
                "coverUrl": cover_url,
                "coverSha256": cover_sha256,
                "order": len(cat["books"]) + 1,
            }
            cat["books"].append(book)
        cat["catalogVersion"] = int(cat.get("catalogVersion", 1)) + 1
        save_catalog(cat)
        return book


def add_page(
    book_id: str,
    title: str,
    assets: Dict[str, Any],
    page_id: Optional[str] = None,
    age_band: str = "3+",
) -> Dict[str, Any]:
    with _lock:
        cat = load_catalog()
        if not any(b["id"] == book_id for b in cat["books"]):
            upsert_book(book_id, book_id.replace("-", " ").title())
            cat = load_catalog()

        pid = page_id or f"{book_id}-{slugify(title)}-{assets['lineArtSha256'][:6]}"
        existing = next((p for p in cat["pages"] if p["id"] == pid), None)
        now = _now_iso()

        if existing:
            existing.update({
                "bookId": book_id,
                "title": title,
                "ageBand": age_band,
                "version": int(existing.get("version", 1)) + 1,
                "withdrawn": False,
                "updatedAt": now,
                **assets,
            })
            page = existing
        else:
            page = {
                "id": pid,
                "bookId": book_id,
                "title": title,
                "ageBand": age_band,
                "version": 1,
                "withdrawn": False,
                "createdAt": now,
                "updatedAt": now,
                **assets,
            }
            cat["pages"].append(page)

        cat["catalogVersion"] = int(cat.get("catalogVersion", 1)) + 1
        save_catalog(cat)
        return page


def withdraw_page(page_id: str) -> bool:
    """
    Mark a page as withdrawn rather than deleting assets abruptly, so children
    with in-progress drawings on their devices keep their work safely.
    """
    with _lock:
        cat = load_catalog()
        page = next((p for p in cat["pages"] if p["id"] == page_id), None)
        if not page:
            return False
        page["withdrawn"] = True
        page["version"] = int(page.get("version", 1)) + 1
        page["updatedAt"] = _now_iso()
        cat["catalogVersion"] = int(cat.get("catalogVersion", 1)) + 1
        save_catalog(cat)
        return True
