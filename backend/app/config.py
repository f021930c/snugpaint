import os
import secrets
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = Path(os.environ.get("COLOURING_DATA_DIR", str(ROOT_DIR / "data")))
ASSETS_DIR = DATA_DIR / "assets"
INBOX_DIR = DATA_DIR / "inbox"
PROCESSED_DIR = DATA_DIR / "processed"
CATALOG_PATH = DATA_DIR / "catalog.json"
FRONTEND_DIST = Path(os.environ.get("COLOURING_FRONTEND_DIST", str(ROOT_DIR / "frontend" / "dist")))

# Admin credentials (set ADMIN_PASSWORD in environment for production)
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "colouring-admin")
SESSION_SECRET = os.environ.get("SESSION_SECRET", "") or secrets.token_hex(32)

MAX_UPLOAD_BYTES = 40 * 1024 * 1024  # 40 MB max per upload
MAX_CANVAS_SIDE = 1200  # Capped resolution for fast rendering on older tablets
THUMB_MAX_SIDE = 360
REF_MAX_SIDE = 480
COVER_MAX_SIDE = 640

ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".pdf"}

for d in (DATA_DIR, ASSETS_DIR, INBOX_DIR, PROCESSED_DIR):
    d.mkdir(parents=True, exist_ok=True)
