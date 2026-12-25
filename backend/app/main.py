import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse, JSONResponse

from .catalog import catalog_etag, load_catalog
from .config import ASSETS_DIR, DATA_DIR, FRONTEND_DIST
from .watcher import start_inbox_watcher

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

_observer = None


@asynccontextmanager
async def lifespan(_app: FastAPI):
    global _observer
    _observer = start_inbox_watcher()
    yield
    if _observer:
        _observer.stop()
        _observer.join(timeout=3)


app = FastAPI(title="SnugPaint — Kids Colouring App", docs_url=None, redoc_url=None, lifespan=lifespan)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(), interest-cohort=()"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; "
        "script-src 'self'; "
        "style-src 'self' 'unsafe-inline'; "
        "img-src 'self' data: blob:; "
        "connect-src 'self'; "
        "font-src 'self' data:; "
        "manifest-src 'self'; "
        "worker-src 'self'; "
        "frame-ancestors 'none'; "
        "base-uri 'self';"
    )
    return response


@app.get("/api/health")
def health():
    return {"status": "ok", "app": "SnugPaint"}


@app.get("/.well-known/assetlinks.json")
def assetlinks():
    """Serves Android Digital Asset Links for Google Play Store / Android TWA signature verification."""
    links_path = DATA_DIR / "assetlinks.json"
    if links_path.exists():
        return FileResponse(links_path, media_type="application/json", headers={"Cache-Control": "no-cache"})
    return JSONResponse(content=[], headers={"Cache-Control": "no-cache"})


@app.get("/api/books")
def get_books(request: Request):
    """Lightweight index of all colouring books (50+ categories) with page counts."""
    cat = load_catalog()
    counts = {}
    for p in cat.get("pages", []):
        if not p.get("withdrawn"):
            bid = p["bookId"]
            counts[bid] = counts.get(bid, 0) + 1
    books = [{**b, "pageCount": counts.get(b["id"], 0)} for b in cat.get("books", [])]
    payload = {
        "schemaVersion": cat.get("schemaVersion", 1),
        "catalogVersion": cat.get("catalogVersion", 1),
        "updatedAt": cat.get("updatedAt"),
        "books": books,
    }
    etag = catalog_etag(payload)
    if request.headers.get("if-none-match") == etag:
        return Response(status_code=304, headers={"ETag": etag, "Cache-Control": "no-cache"})
    return JSONResponse(content=payload, headers={"ETag": etag, "Cache-Control": "no-cache"})


@app.get("/api/books/{book_id}/pages")
def get_book_pages(book_id: str, request: Request):
    """Returns all active colouring pages for a specific book/category."""
    cat = load_catalog()
    book = next((b for b in cat.get("books", []) if b["id"] == book_id), None)
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    pages = [p for p in cat.get("pages", []) if p["bookId"] == book_id and not p.get("withdrawn")]
    payload = {
        "book": book,
        "catalogVersion": cat.get("catalogVersion", 1),
        "pages": pages,
    }
    etag = catalog_etag(payload)
    if request.headers.get("if-none-match") == etag:
        return Response(status_code=304, headers={"ETag": etag, "Cache-Control": "no-cache"})
    return JSONResponse(content=payload, headers={"ETag": etag, "Cache-Control": "no-cache"})


@app.get("/api/catalog")
def get_catalog(request: Request):
    cat = load_catalog()
    etag = catalog_etag(cat)
    if request.headers.get("if-none-match") == etag:
        return Response(status_code=304, headers={"ETag": etag, "Cache-Control": "no-cache"})
    return JSONResponse(content=cat, headers={"ETag": etag, "Cache-Control": "no-cache"})


@app.get("/api/assets/{filename}")
def get_asset(filename: str):
    if "/" in filename or "\\" in filename or ".." in filename:
        raise HTTPException(status_code=400, detail="Invalid filename")
    path = ASSETS_DIR / filename
    if not path.exists() or not path.is_file():
        raise HTTPException(status_code=404, detail="Asset not found")
    return FileResponse(
        path,
        headers={"Cache-Control": "public, max-age=31536000, immutable"},
    )


@app.get("/download/snugpaint.apk")
def download_apk():
    """Serves the signed Android APK for SnugPaint when built."""
    apk_path = DATA_DIR / "snugpaint.apk"
    if not apk_path.exists():
        raise HTTPException(status_code=404, detail="Android APK not published yet")
    return FileResponse(
        apk_path,
        media_type="application/vnd.android.package-archive",
        filename="SnugPaint.apk",
        headers={"Cache-Control": "no-cache"},
    )


@app.get("/{full_path:path}")
def serve_spa(full_path: str):
    if not FRONTEND_DIST.exists():
        return JSONResponse({"status": "backend-ready", "message": "Frontend not built yet."})

    target = (FRONTEND_DIST / full_path).resolve()
    dist_root = FRONTEND_DIST.resolve()
    if full_path and target.is_file() and str(target).startswith(str(dist_root)):
        headers = {}
        if full_path.startswith("assets/"):
            headers["Cache-Control"] = "public, max-age=31536000, immutable"
        else:
            headers["Cache-Control"] = "no-cache"
        return FileResponse(target, headers=headers)

    index_file = dist_root / "index.html"
    if index_file.exists():
        return FileResponse(index_file, headers={"Cache-Control": "no-cache"})
    return JSONResponse({"status": "backend-ready", "message": "Frontend index.html missing."})
