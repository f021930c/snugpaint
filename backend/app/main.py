import html
import json
import logging
import re
from contextlib import asynccontextmanager
from urllib.parse import unquote

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse

from .catalog import catalog_etag, load_catalog
from .config import ASSETS_DIR, DATA_DIR, FRONTEND_DIST
from .watcher import start_inbox_watcher

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

SITE_ORIGIN = "https://colouring.faleiro.uk"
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


@app.get("/api/version")
def get_version():
    """Returns current app version and catalogVersion so browsers auto-clear stale caches on deploys."""
    version_file = DATA_DIR.parent / "VERSION"
    ver = version_file.read_text(encoding="utf-8").strip() if version_file.exists() else "0.0.6"
    cat = load_catalog()
    return JSONResponse(
        content={"version": ver, "catalogVersion": cat.get("catalogVersion", 1)},
        headers={"Cache-Control": "no-store"},
    )


@app.get("/.well-known/assetlinks.json")
def assetlinks():
    """Serves Android Digital Asset Links for Google Play Store / Android TWA signature verification."""
    links_path = DATA_DIR / "assetlinks.json"
    if links_path.exists():
        return FileResponse(links_path, media_type="application/json", headers={"Cache-Control": "no-cache"})
    return JSONResponse(content=[], headers={"Cache-Control": "no-cache"})


@app.get("/sitemap.xml")
def dynamic_sitemap():
    """Dynamically lists Home, every /category/{bookId}, and every /category/{bookId}/{pageId} for Google SEO."""
    cat = load_catalog()
    updated = (cat.get("updatedAt") or "2026-12-25")[:10]
    urls = [
        f"  <url><loc>{SITE_ORIGIN}/</loc><lastmod>{updated}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>"
    ]
    for book in cat.get("books", []):
        bid = book["id"]
        urls.append(
            f"  <url><loc>{SITE_ORIGIN}/category/{bid}</loc><lastmod>{updated}</lastmod><changefreq>weekly</changefreq><priority>0.9</priority></url>"
        )
    for page in cat.get("pages", []):
        if page.get("withdrawn"):
            continue
        bid = page["bookId"]
        pid = page["id"]
        p_mod = (page.get("updatedAt") or updated)[:10]
        urls.append(
            f"  <url><loc>{SITE_ORIGIN}/category/{bid}/{pid}</loc><lastmod>{p_mod}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>"
        )

    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(urls)
        + "\n</urlset>\n"
    )
    return Response(content=xml, media_type="application/xml", headers={"Cache-Control": "no-cache"})


@app.get("/api/books")
def get_books(request: Request):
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
    apk_path = DATA_DIR / "snugpaint.apk"
    if not apk_path.exists():
        raise HTTPException(status_code=404, detail="Android APK not published yet")
    return FileResponse(
        apk_path,
        media_type="application/vnd.android.package-archive",
        filename="SnugPaint.apk",
        headers={"Cache-Control": "no-cache"},
    )


def _inject_route_seo(raw_html: str, full_path: str) -> str:
    """Inject per-category and per-drawing SEO <title>, meta description, canonical, OG & JSON-LD."""
    parts = [unquote(p) for p in full_path.strip("/").split("/") if p]
    if len(parts) < 2 or parts[0] != "category":
        return raw_html

    cat = load_catalog()
    book_id = parts[1]
    book = next((b for b in cat.get("books", []) if b["id"] == book_id), None)
    if not book:
        return raw_html

    page = None
    if len(parts) >= 3:
        page_id = parts[2]
        page = next((p for p in cat.get("pages", []) if p["id"] == page_id and p["bookId"] == book_id), None)

    if page:
        title = f"{page['title']} — Free {book['title']} Colouring Page | SnugPaint"
        desc = (
            f"Colour {page['title']} online for free in SnugPaint! Clean, ad-free "
            f"{book['title'].lower()} colouring page for children aged 3 to 7 with finger touch and active stylus."
        )
        canonical = f"{SITE_ORIGIN}/category/{book_id}/{page['id']}"
        og_image = f"{SITE_ORIGIN}{page['thumbUrl']}"
        extra_ld = {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "SnugPaint", "item": f"{SITE_ORIGIN}/"},
                {"@type": "ListItem", "position": 2, "name": book["title"], "item": f"{SITE_ORIGIN}/category/{book_id}"},
                {"@type": "ListItem", "position": 3, "name": page["title"], "item": canonical},
            ],
        }
    else:
        title = f"{book['title']} Colouring Pages — Free Kids Colouring Book | SnugPaint"
        desc = (
            f"Explore free, ad-free {book['title'].lower()} colouring pages for kids aged 3 to 7 on SnugPaint. "
            "Works offline on tablets, phones, and Android with finger touch and active stylus."
        )
        canonical = f"{SITE_ORIGIN}/category/{book_id}"
        og_image = f"{SITE_ORIGIN}{book.get('coverUrl') or '/icon-512.png'}"
        extra_ld = {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "SnugPaint", "item": f"{SITE_ORIGIN}/"},
                {"@type": "ListItem", "position": 2, "name": book["title"], "item": canonical},
            ],
        }

    esc_title = html.escape(title)
    esc_desc = html.escape(desc, quote=True)
    esc_canon = html.escape(canonical, quote=True)
    esc_img = html.escape(og_image, quote=True)

    out = re.sub(r"<title>.*?</title>", f"<title>{esc_title}</title>", raw_html, count=1, flags=re.DOTALL)
    out = re.sub(
        r'<meta\s+name="description"\s+content="[^"]*"\s*/?>',
        f'<meta name="description" content="{esc_desc}" />',
        out,
        count=1,
        flags=re.DOTALL,
    )
    out = re.sub(
        r'<link\s+rel="canonical"\s+href="[^"]*"\s*/?>',
        f'<link rel="canonical" href="{esc_canon}" />',
        out,
        count=1,
    )
    out = re.sub(r'<meta\s+property="og:title"\s+content="[^"]*"\s*/?>', f'<meta property="og:title" content="{esc_title}" />', out, count=1)
    out = re.sub(r'<meta\s+property="og:description"\s+content="[^"]*"\s*/?>', f'<meta property="og:description" content="{esc_desc}" />', out, count=1, flags=re.DOTALL)
    out = re.sub(r'<meta\s+property="og:url"\s+content="[^"]*"\s*/?>', f'<meta property="og:url" content="{esc_canon}" />', out, count=1)
    out = re.sub(r'<meta\s+property="og:image"\s+content="[^"]*"\s*/?>', f'<meta property="og:image" content="{esc_img}" />', out, count=1)

    breadcrumb_script = f'<script type="application/ld+json">{json.dumps(extra_ld)}</script>\n  </head>'
    out = out.replace("</head>", breadcrumb_script, 1)
    return out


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
        raw_html = index_file.read_text(encoding="utf-8")
        rendered = _inject_route_seo(raw_html, full_path)
        return HTMLResponse(content=rendered, headers={"Cache-Control": "no-cache"})
    return JSONResponse({"status": "backend-ready", "message": "Frontend index.html missing."})
