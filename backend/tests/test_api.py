import io
import os
import tempfile

# Use an isolated temporary data directory for tests so production data/ is never polluted
_tmp_dir = tempfile.mkdtemp(prefix="snugpaint-test-")
os.environ["COLOURING_DATA_DIR"] = _tmp_dir

from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.catalog import add_page, upsert_book
from app.main import app
from app.processor import normalize_line_art, process_line_art_bytes


def _sample_png(line_rgb=(120, 120, 120)) -> bytes:
    img = Image.new("RGB", (300, 300), (255, 255, 255))
    d = ImageDraw.Draw(img)
    d.rectangle([50, 50, 250, 250], outline=line_rgb, width=6)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_normalize_line_art_handles_light_grey():
    img = Image.open(io.BytesIO(_sample_png((140, 140, 140))))
    line_rgba, thumb = normalize_line_art(img)
    assert line_rgba.getpixel((150, 150))[3] == 0
    assert line_rgba.getpixel((50, 150))[3] == 255
    assert thumb.size[0] <= 360


def test_health_books_pages_and_no_public_admin():
    upsert_book("cats", "Cats & Kittens", color="#FF7A59", emoji="🐱")
    assets = process_line_art_bytes(_sample_png())
    add_page("cats", "Happy Cat", assets)

    client = TestClient(app)
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["app"] == "SnugPaint"

    # Public admin endpoints must be removed (404 or SPA fallback, never 200 JSON auth)
    r_admin = client.post("/api/admin/login", json={"password": "x"})
    assert r_admin.status_code in (404, 405)

    # Books endpoint with ETag
    b1 = client.get("/api/books")
    assert b1.status_code == 200
    assert b1.json()["books"][0]["pageCount"] == 1
    assert "Content-Security-Policy" in b1.headers
    b2 = client.get("/api/books", headers={"If-None-Match": b1.headers["etag"]})
    assert b2.status_code == 304

    # Per-book pages endpoint
    p1 = client.get("/api/books/cats/pages")
    assert p1.status_code == 200
    assert len(p1.json()["pages"]) == 1

    # Assetlinks endpoint ready for Android TWA
    al = client.get("/.well-known/assetlinks.json")
    assert al.status_code == 200


def test_ai_scraper_honeypot_and_seo_bot_access():
    client = TestClient(app)

    # Legitimate Googlebot gets real SEO access (never diverted to decoy)
    g = client.get("/api/books", headers={"User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"})
    assert g.status_code == 200
    assert "geometric-shapes-demo" not in g.text

    # AI training crawler (GPTBot) gets diverted to harmless decoy JSON
    gpt = client.get("/api/books", headers={"User-Agent": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2"})
    assert gpt.status_code == 200
    assert gpt.json()["books"][0]["id"] == "geometric-shapes-demo"

    # Honeypot trap flags external IP and diverts subsequent requests to decoy
    trap_headers = {"CF-Connecting-IP": "203.0.113.99", "User-Agent": "Mozilla/5.0 Chrome/120"}
    hp = client.get("/api/v1/export-all", headers=trap_headers)
    assert hp.status_code == 200
    assert hp.json()["books"][0]["id"] == "geometric-shapes-demo"

    after = client.get("/api/books", headers=trap_headers)
    assert after.status_code == 200
    assert after.json()["books"][0]["id"] == "geometric-shapes-demo"

    # External hotlink to assets is blocked (403)
    hl = client.get("/api/assets/fake.png", headers={"Referer": "https://evil-copycat.example/steal"})
    assert hl.status_code == 403


def test_security_headers_https_redirect_and_search():
    client = TestClient(app)

    # Security headers & CSP directives
    r = client.get("/api/health")
    assert r.status_code == 200
    csp = r.headers["content-security-policy"]
    assert "object-src 'none'" in csp
    assert "form-action 'self'" in csp
    assert "media-src 'self' data: blob:" in csp
    assert "max-age=31536000" in r.headers["strict-transport-security"]

    # OpenAPI JSON disabled (falls through to SPA HTML, never serves OpenAPI schema) & /.env returns clean 404
    oa = client.get("/openapi.json")
    assert "application/json" not in oa.headers.get("content-type", "")
    assert '"openapi"' not in oa.text
    assert client.get("/.env", headers={"CF-Connecting-IP": "198.51.100.7"}).status_code == 404
    assert client.get("/api/books", headers={"CF-Connecting-IP": "198.51.100.7"}).status_code == 200

    # Plain HTTP on public domain redirects 301 -> HTTPS
    redir = client.get(
        "/api/health",
        headers={"Host": "colouring.faleiro.uk", "X-Forwarded-Proto": "http"},
        follow_redirects=False,
    )
    assert redir.status_code == 301
    assert redir.headers["location"].startswith("https://colouring.faleiro.uk/")

    # Search finds matching drawing
    sr = client.get("/api/search?q=happy")
    assert sr.status_code == 200
    assert any(p["title"] == "Happy Cat" for p in sr.json()["pages"])
