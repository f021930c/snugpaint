import logging
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel

from .auth import check_password, clear_session_cookie, require_admin, set_session_cookie, verify_session_token, COOKIE_NAME
from .catalog import add_page, catalog_etag, load_catalog, slugify, upsert_book, withdraw_page
from .config import ALLOWED_EXTENSIONS, ASSETS_DIR, FRONTEND_DIST, MAX_UPLOAD_BYTES
from .processor import extract_pdf_pages, process_colour_image, process_line_art_bytes
from .watcher import scan_inbox_once, start_inbox_watcher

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
    return {"status": "ok"}


@app.get("/.well-known/assetlinks.json")
def assetlinks():
    """Serves Android Digital Asset Links for Google Play Store TWA signature verification."""
    links_path = ASSETS_DIR.parent / "assetlinks.json"
    if links_path.exists():
        return FileResponse(links_path, media_type="application/json", headers={"Cache-Control": "no-cache"})
    return JSONResponse(content=[], headers={"Cache-Control": "no-cache"})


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


class LoginRequest(BaseModel):
    password: str


@app.get("/api/admin/status")
def admin_status(request: Request):
    token = request.cookies.get(COOKIE_NAME, "")
    return {"authenticated": verify_session_token(token)}


@app.post("/api/admin/login")
def admin_login(body: LoginRequest, request: Request, response: Response):
    ip = request.client.host if request.client else "unknown"
    if not check_password(ip, body.password):
        raise HTTPException(status_code=401, detail="Invalid password")
    set_session_cookie(response)
    return {"authenticated": True}


@app.post("/api/admin/logout")
def admin_logout(response: Response):
    clear_session_cookie(response)
    return {"authenticated": False}


@app.post("/api/admin/upload", dependencies=[Depends(require_admin)])
async def admin_upload(
    file: UploadFile = File(...),
    book_title: str = Form("My Uploads"),
    book_color: str = Form("#FF7A59"),
    page_title: str = Form(""),
    age_band: str = Form("3-7"),
    first_page_is_cover: bool = Form(False),
    reference: Optional[UploadFile] = File(None),
    cover: Optional[UploadFile] = File(None),
):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Unsupported file type '{ext}'. Use PNG, JPG, WebP, or PDF.")

    raw = await file.read()
    if not raw or len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=400, detail="File is empty or exceeds 40 MB limit.")

    book_id = slugify(book_title)
    cover_url, cover_sha = None, None
    if cover is not None:
        cover_bytes = await cover.read()
        if cover_bytes:
            cover_url, cover_sha = process_colour_image(cover_bytes, kind="cover")

    ref_bytes = await reference.read() if reference is not None else None

    created_pages = []
    if ext == ".pdf":
        extracted = extract_pdf_pages(raw, first_page_is_cover=first_page_is_cover)
        if not cover_url and extracted["cover"]:
            cover_url, cover_sha = process_colour_image(extracted["cover"], kind="cover")
        upsert_book(book_id, book_title, color=book_color, cover_url=cover_url, cover_sha256=cover_sha)
        for item in extracted["pages"]:
            assets = process_line_art_bytes(item["bytes"])
            created_pages.append(add_page(book_id, item["title"], assets, age_band=age_band))
    else:
        upsert_book(book_id, book_title, color=book_color, cover_url=cover_url, cover_sha256=cover_sha)
        title = page_title.strip() or Path(file.filename or "Drawing").stem.replace("-", " ").replace("_", " ").title()
        assets = process_line_art_bytes(raw, reference_bytes=ref_bytes)
        created_pages.append(add_page(book_id, title, assets, age_band=age_band))

    return {"bookId": book_id, "added": len(created_pages), "pages": created_pages}


@app.post("/api/admin/scan-inbox", dependencies=[Depends(require_admin)])
def admin_scan_inbox():
    count = scan_inbox_once()
    return {"ingested": count}


@app.delete("/api/admin/pages/{page_id}", dependencies=[Depends(require_admin)])
def admin_delete_page(page_id: str):
    if not withdraw_page(page_id):
        raise HTTPException(status_code=404, detail="Page not found")
    return {"withdrawn": page_id}


@app.get("/{full_path:path}")
def serve_spa(full_path: str):
    if not FRONTEND_DIST.exists():
        return JSONResponse({"status": "backend-ready", "message": "Frontend not built yet."})

    # Prevent path traversal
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
