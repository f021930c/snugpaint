import logging
import shutil
import threading
import time
from pathlib import Path

from watchdog.events import FileSystemEventHandler
from watchdog.observers import Observer

from .catalog import add_page, slugify, upsert_book
from .config import ALLOWED_EXTENSIONS, INBOX_DIR, PROCESSED_DIR
from .processor import extract_pdf_pages, process_colour_image, process_line_art_bytes

logger = logging.getLogger("colouring.watcher")


def ingest_inbox_file(file_path: Path) -> int:
    """Ingest a single image or PDF file dropped into data/inbox/[book-name]/."""
    if not file_path.exists() or not file_path.is_file():
        return 0
    if file_path.name.startswith("."):
        return 0
    ext = file_path.suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        return 0

    # Brief settle delay in case a large file is still being copied
    time.sleep(0.3)
    try:
        raw = file_path.read_bytes()
        if not raw:
            return 0
    except OSError:
        return 0

    rel = file_path.relative_to(INBOX_DIR)
    if len(rel.parts) >= 2:
        book_title = rel.parts[0].replace("-", " ").replace("_", " ").title()
        book_id = slugify(rel.parts[0])
    else:
        book_title = "My Uploads"
        book_id = "my-uploads"

    added = 0
    try:
        if ext == ".pdf":
            book_title = file_path.stem.replace("-", " ").replace("_", " ").title()
            book_id = slugify(file_path.stem)
            extracted = extract_pdf_pages(raw, first_page_is_cover=False)
            cover_url, cover_sha = None, None
            if extracted["cover"]:
                cover_url, cover_sha = process_colour_image(extracted["cover"], kind="cover")
            upsert_book(book_id, book_title, cover_url=cover_url, cover_sha256=cover_sha)
            for item in extracted["pages"]:
                assets = process_line_art_bytes(item["bytes"])
                add_page(book_id, item["title"], assets)
                added += 1
        else:
            upsert_book(book_id, book_title)
            title = file_path.stem.replace("-", " ").replace("_", " ").title()
            assets = process_line_art_bytes(raw)
            add_page(book_id, title, assets)
            added += 1

        # Move processed file out of inbox
        dest = PROCESSED_DIR / f"{int(time.time())}-{file_path.name}"
        shutil.move(str(file_path), str(dest))
        logger.info("Ingested %s -> %d page(s) in book '%s'", file_path.name, added, book_id)
    except Exception as exc:
        logger.exception("Failed to ingest %s: %s", file_path, exc)

    return added


def scan_inbox_once() -> int:
    total = 0
    for path in sorted(INBOX_DIR.rglob("*")):
        if path.is_file() and path.suffix.lower() in ALLOWED_EXTENSIONS:
            total += ingest_inbox_file(path)
    return total


class _InboxHandler(FileSystemEventHandler):
    def on_created(self, event):
        if not event.is_directory:
            threading.Thread(target=ingest_inbox_file, args=(Path(event.src_path),), daemon=True).start()

    def on_moved(self, event):
        if not event.is_directory:
            threading.Thread(target=ingest_inbox_file, args=(Path(event.dest_path),), daemon=True).start()


def start_inbox_watcher() -> Observer:
    scan_inbox_once()
    observer = Observer()
    observer.schedule(_InboxHandler(), str(INBOX_DIR), recursive=True)
    observer.daemon = True
    observer.start()
    logger.info("Watching %s for new colouring sheets", INBOX_DIR)
    return observer
