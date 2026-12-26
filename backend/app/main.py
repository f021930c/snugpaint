import html
import json
import logging
import re
from contextlib import asynccontextmanager
from urllib.parse import unquote

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, RedirectResponse

from .catalog import catalog_etag, load_catalog
from .config import ASSETS_DIR, DATA_DIR, FRONTEND_DIST
from .security import (
    HONEYPOT_PATHS,
    SENSITIVE_404_PATHS,
    build_decoy_html,
    build_decoy_json,
    check_rate_limit,
    get_client_ip,
    is_blocked_scraper,
    is_hotlink_blocked,
    is_ip_trapped,
    log_security_event,
    trap_ip,
)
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


app = FastAPI(
    title="SnugPaint — Kids Colouring App",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
    lifespan=lifespan,
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logging.exception("Unhandled error on %s", request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


@app.middleware("http")
async def anti_scraper_and_security_headers(request: Request, call_next):
    # 0. Redirect plain HTTP requests on the public domain to HTTPS (301)
    host = (request.headers.get("host") or "").split(":")[0].lower()
    forwarded_proto = (request.headers.get("x-forwarded-proto") or "").split(",")[0].strip().lower()
    if host == "colouring.faleiro.uk" and forwarded_proto == "http":
        https_url = str(request.url.replace(scheme="https"))
        return RedirectResponse(url=https_url, status_code=301)

    path = request.url.path
    ua = request.headers.get("user-agent", "")
    ip = get_client_ip(request)

    # 1a. Sensitive probe paths always return clean 404 (never trap shared NAT IPs during security scans)
    if path in SENSITIVE_404_PATHS or path.startswith("/.git/"):
        return Response(status_code=404, content="Not Found")

    # 1b. Honeypot trap endpoints: flag IP and serve harmless decoy (never real data)
    if path in HONEYPOT_PATHS or path.startswith("/honey/"):
        if path in HONEYPOT_PATHS:
            trap_ip(ip, path, ua)
        if path.endswith(".svg"):
            svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect x="30" y="30" width="140" height="140" fill="none" stroke="#000" stroke-width="4"/></svg>'
            return Response(content=svg, media_type="image/svg+xml", headers={"X-Robots-Tag": "noindex, noai, noimageai"})
        if path.startswith("/api/"):
            return JSONResponse(content=build_decoy_json(), headers={"X-Robots-Tag": "noindex, noai"})
        return HTMLResponse(content=build_decoy_html(), headers={"X-Robots-Tag": "noindex, nofollow, noai, noimageai"})

    # 2. Known AI training crawlers, bulk site rippers, or previously honeypot-trapped non-browser clients
    #    (Always keep /robots.txt, /privacy, /terms, /cookies accessible; never divert real browsers on shared NAT)
    is_real_browser = bool(request.headers.get("sec-fetch-mode") or request.headers.get("sec-fetch-dest"))
    if path not in ("/robots.txt", "/privacy", "/terms", "/cookies", "/api/health"):
        if is_blocked_scraper(ua) or (is_ip_trapped(ip) and not is_real_browser):
            log_security_event("SCRAPER_DIVERTED", ip, path, ua)
            if path.startswith("/api/"):
                return JSONResponse(content=build_decoy_json(), headers={"X-Robots-Tag": "noindex, noai"})
            return HTMLResponse(content=build_decoy_html(), headers={"X-Robots-Tag": "noindex, nofollow, noai, noimageai"})

    # 3. Sliding-window rate limiting on API & assets (generous for real offline PWA sync, stops bulk rippers)
    if path.startswith("/api/assets/"):
        if is_hotlink_blocked(request):
            log_security_event("HOTLINK_BLOCKED", ip, path, ua)
            return Response(status_code=403, content="Hotlinking is not permitted.")
        if not check_rate_limit(ip, "assets", max_requests=450, window_seconds=60):
            log_security_event("RATE_LIMIT_ASSETS", ip, path, ua)
            return JSONResponse(status_code=429, content={"detail": "Too many requests. Please slow down."})
    elif path.startswith("/api/") and path != "/api/health":
        if not check_rate_limit(ip, "api", max_requests=90, window_seconds=60):
            log_security_event("RATE_LIMIT_API", ip, path, ua)
            return JSONResponse(status_code=429, content={"detail": "Too many requests. Please slow down."})

    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Cross-Origin-Opener-Policy"] = "same-origin"
    response.headers["Referrer-Policy"] = "same-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(), interest-cohort=()"
    response.headers["X-Robots-Tag"] = "noai, noimageai"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; "
        "script-src 'self'; "
        "style-src 'self' 'unsafe-inline'; "
        "img-src 'self' data: blob:; "
        "media-src 'self' data: blob:; "
        "connect-src 'self'; "
        "font-src 'self' data:; "
        "manifest-src 'self'; "
        "worker-src 'self'; "
        "object-src 'none'; "
        "form-action 'self'; "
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
        f"  <url><loc>{SITE_ORIGIN}/</loc><lastmod>{updated}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>",
        f"  <url><loc>{SITE_ORIGIN}/privacy</loc><lastmod>{updated}</lastmod><changefreq>monthly</changefreq><priority>0.5</priority></url>",
        f"  <url><loc>{SITE_ORIGIN}/terms</loc><lastmod>{updated}</lastmod><changefreq>monthly</changefreq><priority>0.5</priority></url>",
        f"  <url><loc>{SITE_ORIGIN}/cookies</loc><lastmod>{updated}</lastmod><changefreq>monthly</changefreq><priority>0.5</priority></url>",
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


def _render_legal_page(title: str, canonical_path: str, body_html: str) -> HTMLResponse:
    page_html = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{html.escape(title)} | SnugPaint</title>
  <link rel="canonical" href="{SITE_ORIGIN}{canonical_path}" />
  <link rel="icon" href="/favicon.ico" sizes="any" />
  <style>
    body {{ font-family: ui-rounded, system-ui, -apple-system, sans-serif; background: #FFF8F0; color: #1E293B; margin: 0; padding: 24px 16px; line-height: 1.65; }}
    main {{ max-width: 780px; margin: 0 auto; background: #FFFFFF; border-radius: 24px; padding: 28px 24px; box-shadow: 0 10px 30px rgba(15,23,42,0.08); }}
    h1 {{ margin-top: 0; font-size: 1.6rem; color: #0F172A; }}
    h2 {{ font-size: 1.15rem; color: #0F172A; margin-top: 1.4rem; }}
    nav {{ display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 20px; }}
    nav a {{ text-decoration: none; background: #FFF7ED; color: #C2410C; font-weight: 700; padding: 8px 14px; border-radius: 14px; font-size: 0.9rem; }}
    ul {{ padding-left: 20px; }}
    li {{ margin-bottom: 10px; }}
    table {{ width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 0.92rem; }}
    th, td {{ border: 1px solid #E2E8F0; padding: 10px; text-align: left; }}
    th {{ background: #F8FAFC; }}
    a {{ color: #EA580C; font-weight: 700; }}
  </style>
</head>
<body>
  <main>
    <nav>
      <a href="/">&larr; Back to SnugPaint</a>
      <a href="/privacy">Privacy Policy</a>
      <a href="/terms">Terms &amp; DMCA</a>
      <a href="/cookies">Cookies &amp; Data Safety</a>
    </nav>
    {body_html}
    <p style="margin-top:24px;font-size:0.88rem;color:#64748B;">
      Effective December 2026 &bull; SnugPaint (<code>https://colouring.faleiro.uk</code> &amp; Android <code>uk.faleiro.snugpaint</code>) &bull; Contact / DMCA / Objections: <a href="mailto:f021930c@gmail.com">f021930c@gmail.com</a>
    </p>
  </main>
</body>
</html>"""
    return HTMLResponse(content=page_html, headers={"Cache-Control": "no-cache"})


@app.get("/privacy")
def standalone_privacy():
    return _render_legal_page(
        "Privacy Policy & Children's Privacy Notice",
        "/privacy",
        """<h1>Privacy Policy &amp; Children&rsquo;s Privacy Notice</h1>
        <p>This Privacy Policy applies to the <strong>SnugPaint</strong> web application (<strong>https://colouring.faleiro.uk</strong>) and the <strong>SnugPaint</strong> Android application (<code>uk.faleiro.snugpaint</code>), designed for ages 3 and up, including children under parental or legal guardian supervision.</p>
        <ul>
          <li><strong>Zero Personal Data Collected:</strong> SnugPaint does not request, collect, store, sell, rent, or share names, email addresses, ages, photos, audio recordings, location data, advertising IDs, or any personally identifiable information (PII) from children or adults.</li>
          <li><strong>No Accounts, No Ads, No Third-Party Tracking SDKs:</strong> There is no registration, no advertising, no in-app purchases, no third-party analytics, no social media links, and no behavioural profiling.</li>
          <li><strong>Global Children&rsquo;s Privacy &amp; App Store Compliance:</strong> Designed to comply with the <strong>Google Play Families Policy</strong>, <strong>UK Age Appropriate Design Code (Children&rsquo;s Code)</strong>, <strong>UK &amp; EU GDPR</strong>, <strong>US COPPA &amp; CCPA/CPRA</strong>, <strong>Canada PIPEDA</strong>, <strong>Australia Privacy Act</strong>, <strong>Brazil LGPD</strong>, and <strong>India DPDP Act</strong>.</li>
          <li><strong>Essential Network Delivery Only:</strong> Standard HTTPS transport metadata (IP address and requested file URL) is transiently handled by hosting/CDN infrastructure strictly to serve colouring pages securely and prevent abuse, never for tracking or marketing.</li>
          <li><strong>Parental Rights &amp; Data Deletion:</strong> All coloured artwork stays exclusively on your device. Parents may export PNGs or delete all local data anytime via browser &ldquo;Clear Site Data&rdquo; or Android Settings &rarr; Apps &rarr; SnugPaint &rarr; Storage &rarr; Clear Data.</li>
          <li><strong>Contact &amp; Privacy Inquiries:</strong> Email <a href="mailto:f021930c@gmail.com">f021930c@gmail.com</a>.</li>
        </ul>""",
    )


@app.get("/terms")
def standalone_terms():
    return _render_legal_page(
        "Terms & Conditions, Liability & DMCA Policy",
        "/terms",
        """<h1>Terms &amp; Conditions, Limitation of Liability &amp; DMCA / Takedown Policy</h1>
        <p>By accessing or using <strong>SnugPaint</strong> (<strong>https://colouring.faleiro.uk</strong> or Android <code>uk.faleiro.snugpaint</code>), a parent or legal guardian agrees to these Terms on behalf of themselves and any child using the App.</p>
        <ul>
          <li><strong>Free &ldquo;As-Is&rdquo; Service:</strong> Provided free of charge on an <em>&ldquo;AS IS&rdquo;</em> and <em>&ldquo;AS AVAILABLE&rdquo;</em> basis without warranties of any kind.</li>
          <li><strong>Limitation of Liability:</strong> To the maximum extent permitted by applicable law, the operator of SnugPaint shall not be liable for any direct, indirect, incidental, special, consequential, or punitive damages (including loss of locally saved drawings or service downtime). Nothing excludes liability that cannot legally be excluded under applicable law.</li>
          <li><strong>Parental Supervision &amp; Acceptable Use:</strong> Parents supervise device use and exported files. Illustrations are provided for personal, family, and non-commercial educational colouring only.</li>
          <li><strong>DMCA, Copyright &amp; Content Objections (Notice &amp; Takedown):</strong> In accordance with the US DMCA (17 U.S.C. &sect; 512), UK Copyright, Designs and Patents Act 1988, and international IP standards, anyone who believes content infringes copyright/trademark or has any objection may email <a href="mailto:f021930c@gmail.com">f021930c@gmail.com</a> with: (1) the page URL or illustration title, (2) description of the claim or objection, and (3) contact details and a good-faith statement of authority. Valid requests are promptly reviewed and removed (typically within 48&ndash;72 hours).</li>
          <li><strong>Governing Law &amp; Severability:</strong> Governed by the laws of England and Wales, without prejudice to mandatory consumer or child-protection laws in your jurisdiction.</li>
        </ul>""",
    )


@app.get("/cookies")
def standalone_cookies():
    return _render_legal_page(
        "Cookie Policy & Google Play Data Safety Disclosure",
        "/cookies",
        """<h1>Cookie Policy, Android Permissions &amp; Google Play Data Safety Disclosure</h1>
        <p>SnugPaint uses <strong>zero advertising, analytics, or tracking cookies</strong> and collects <strong>zero personal data</strong>. Only strictly necessary on-device storage is used for offline colouring and saving drawings locally.</p>
        <table>
          <thead><tr><th>Item / Permission</th><th>Purpose &amp; Location</th><th>Sent to Server?</th></tr></thead>
          <tbody>
            <tr><td>Child&rsquo;s coloured drawings &amp; previews</td><td>On-device IndexedDB only</td><td><strong>Never</strong></td></tr>
            <tr><td>Offline colouring pages &amp; app files</td><td>IndexedDB &amp; Service Worker Cache</td><td>Read-only download</td></tr>
            <tr><td>Parent notice acceptance &amp; version</td><td>On-device <code>localStorage</code></td><td><strong>Never</strong></td></tr>
            <tr><td>Android Internet &amp; Gallery Save</td><td>Downloads sheets &amp; saves PNG to <code>Pictures/SnugPaint/</code> on user tap</td><td><strong>Never uploaded</strong></td></tr>
            <tr><td>Advertising / analytics cookies</td><td>Not used anywhere in SnugPaint</td><td><strong>None</strong></td></tr>
          </tbody>
        </table>
        <p>Questions, data inquiries, or objections? Contact <a href="mailto:f021930c@gmail.com">f021930c@gmail.com</a>.</p>""",
    )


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


@app.get("/api/search")
def search_pages(q: str = ""):
    term = q.strip().lower()
    if len(term) < 2:
        return JSONResponse(content={"pages": []}, headers={"Cache-Control": "no-cache"})
    cat = load_catalog()
    book_titles = {b["id"]: b.get("title", "").lower() for b in cat.get("books", [])}
    matches = []
    for p in cat.get("pages", []):
        if p.get("withdrawn"):
            continue
        haystack = f"{p.get('title', '').lower()} {p.get('id', '').lower()} {book_titles.get(p.get('bookId', ''), '')}"
        if term in haystack:
            matches.append(p)
            if len(matches) >= 48:
                break
    return JSONResponse(content={"pages": matches}, headers={"Cache-Control": "no-cache"})


@app.get("/api/catalog")
def get_catalog_disabled(request: Request):
    """Bulk catalog dump is disabled to prevent single-request scraping; divert probes to decoy."""
    ip = get_client_ip(request)
    ua = request.headers.get("user-agent", "")
    log_security_event("BULK_CATALOG_PROBE", ip, "/api/catalog", ua)
    return JSONResponse(content=build_decoy_json(), headers={"Cache-Control": "no-store", "X-Robots-Tag": "noindex, noai"})


@app.get("/api/assets/{filename}")
def get_asset(filename: str):
    if "/" in filename or "\\" in filename or ".." in filename:
        raise HTTPException(status_code=400, detail="Invalid filename")
    assets_root = ASSETS_DIR.resolve()
    path = (assets_root / filename).resolve()
    if not path.is_relative_to(assets_root) or not path.exists() or not path.is_file():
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
        # On Home (/), preload the first category cover image in <head> for instant LCP discovery
        cat = load_catalog()
        books = sorted(cat.get("books", []), key=lambda b: b.get("order", 999))
        if books and books[0].get("coverUrl"):
            cover_href = html.escape(books[0]["coverUrl"], quote=True)
            preload_tag = f'<link rel="preload" as="image" href="{cover_href}" fetchpriority="high" />\n  </head>'
            return raw_html.replace("</head>", preload_tag, 1)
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
        title = page.get("seoTitle") or f"{page['title']} — Free {book['title']} Colouring Page for Kids | SnugPaint"
        desc = page.get("seoDescription") or (
            f"Colour {page['title']} online for free or print at home! Clean, ad-free "
            f"{book['title'].lower()} colouring page for ages 3 and up with finger touch and active stylus."
        )
        keywords = page.get("seoKeywords") or (
            f"{page['title'].lower()} colouring page, free {book['title'].lower()} colouring pages, colouring ages 3+, SnugPaint"
        )
        canonical = f"{SITE_ORIGIN}/category/{book_id}/{page['id']}"
        og_image = f"{SITE_ORIGIN}{page['thumbUrl']}"
        extra_ld = [
            {
                "@context": "https://schema.org",
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "SnugPaint", "item": f"{SITE_ORIGIN}/"},
                    {"@type": "ListItem", "position": 2, "name": book["title"], "item": f"{SITE_ORIGIN}/category/{book_id}"},
                    {"@type": "ListItem", "position": 3, "name": page["title"], "item": canonical},
                ],
            },
            {
                "@context": "https://schema.org",
                "@type": "ImageObject",
                "name": page["title"],
                "description": desc,
                "url": canonical,
                "contentUrl": f"{SITE_ORIGIN}{page['lineArtUrl']}",
                "thumbnailUrl": og_image,
                "isAccessibleForFree": True,
                "typicalAgeRange": "3+",
                "isFamilyFriendly": True,
            },
        ]
    else:
        title = book.get("seoTitle") or f"{book['title']} Colouring Pages — Free Kids Colouring Book | SnugPaint"
        desc = book.get("seoDescription") or (
            f"Explore free, ad-free {book['title'].lower()} colouring pages for ages 3 and up on SnugPaint. "
            "Works offline on tablets, phones, and Android with finger touch and active stylus."
        )
        keywords = f"{book['title'].lower()} colouring pages, free colouring book, ages 3+, printable colouring, SnugPaint"
        canonical = f"{SITE_ORIGIN}/category/{book_id}"
        og_image = f"{SITE_ORIGIN}{book.get('coverUrl') or '/icon-512.png'}"
        extra_ld = [
            {
                "@context": "https://schema.org",
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "SnugPaint", "item": f"{SITE_ORIGIN}/"},
                    {"@type": "ListItem", "position": 2, "name": book["title"], "item": canonical},
                ],
            },
        ]

    esc_title = html.escape(title)
    esc_desc = html.escape(desc, quote=True)
    esc_kw = html.escape(keywords, quote=True)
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
    out = re.sub(r'<meta\s+name="twitter:title"\s+content="[^"]*"\s*/?>', f'<meta name="twitter:title" content="{esc_title}" />', out, count=1)
    out = re.sub(r'<meta\s+name="twitter:description"\s+content="[^"]*"\s*/?>', f'<meta name="twitter:description" content="{esc_desc}" />', out, count=1, flags=re.DOTALL)
    out = re.sub(r'<meta\s+name="twitter:image"\s+content="[^"]*"\s*/?>', f'<meta name="twitter:image" content="{esc_img}" />', out, count=1)

    extra_head = (
        f'<meta name="keywords" content="{esc_kw}" />\n    '
        + "\n    ".join(
            f'<script type="application/ld+json">{json.dumps(ld).replace("</", "<\\/")}</script>'
            for ld in extra_ld
        )
        + "\n  </head>"
    )
    out = out.replace("</head>", extra_head, 1)
    return out


@app.get("/{full_path:path}")
def serve_spa(full_path: str):
    if not FRONTEND_DIST.exists():
        return JSONResponse({"status": "backend-ready", "message": "Frontend not built yet."})

    target = (FRONTEND_DIST / full_path).resolve()
    dist_root = FRONTEND_DIST.resolve()
    if full_path and target.is_file() and target.is_relative_to(dist_root):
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
