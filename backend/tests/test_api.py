import io
import os
import tempfile
from pathlib import Path

# Use an isolated temporary data directory for tests so production data/ is never polluted
_tmp_dir = tempfile.mkdtemp(prefix="colouring-test-")
os.environ["COLOURING_DATA_DIR"] = _tmp_dir

import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.main import app
from app.processor import normalize_line_art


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
    # Center should be transparent (white background removed)
    assert line_rgba.getpixel((150, 150))[3] == 0
    # Outline should be opaque dark
    assert line_rgba.getpixel((50, 150))[3] == 255
    assert thumb.size[0] <= 360


def test_health_and_catalog_etag():
    client = TestClient(app)
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

    c1 = client.get("/api/catalog")
    assert c1.status_code == 200
    etag = c1.headers["etag"]
    assert "books" in c1.json()
    assert "Content-Security-Policy" in c1.headers

    c2 = client.get("/api/catalog", headers={"If-None-Match": etag})
    assert c2.status_code == 304


def test_admin_auth_upload_and_withdraw():
    client = TestClient(app)
    # Unauthorized upload rejected
    r_unauth = client.post(
        "/api/admin/upload",
        files={"file": ("test.png", _sample_png(), "image/png")},
        data={"book_title": "Test Book"},
    )
    assert r_unauth.status_code == 401

    # Login
    pw = os.environ.get("ADMIN_PASSWORD", "colouring-admin")
    r_login = client.post("/api/admin/login", json={"password": pw})
    assert r_login.status_code == 200
    assert r_login.json()["authenticated"] is True

    # Upload
    r_up = client.post(
        "/api/admin/upload",
        files={"file": ("star.png", _sample_png(), "image/png")},
        data={"book_title": "Test Book", "page_title": "Test Star"},
    )
    assert r_up.status_code == 200
    data = r_up.json()
    assert data["added"] == 1
    page_id = data["pages"][0]["id"]
    asset_url = data["pages"][0]["lineArtUrl"]

    # Asset served with immutable cache header
    r_asset = client.get(asset_url)
    assert r_asset.status_code == 200
    assert "immutable" in r_asset.headers.get("cache-control", "")

    # Withdraw
    r_del = client.delete(f"/api/admin/pages/{page_id}")
    assert r_del.status_code == 200
    assert r_del.json()["withdrawn"] == page_id
