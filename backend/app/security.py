"""
Anti-scraping, AI-crawler decoy honeypot, hotlink protection, and rate limiting for SnugPaint.
- Keeps Googlebot, Googlebot-Image, Bingbot, DuckDuckBot, real browsers, and the Android app 100% fast & unaffected.
- Diverts known AI training crawlers, site rippers, and honeypot-tripped IPs to harmless decoy responses.
- Logs all security/honeypot events to /var/log/snugpaint/security.log (rotated daily, 7-day retention).
"""
from __future__ import annotations

import time
from collections import deque
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

from fastapi import Request

SECURITY_LOG = Path("/var/log/snugpaint/security.log")

# Legitimate search engines we WANT for SEO (never blocked or honeypotted)
SEO_ALLOW_BOTS = (
    "googlebot",
    "google-inspectiontool",
    "bingbot",
    "duckduckbot",
    "slurp",
    "applebot/",
)

# Known AI training crawlers, LLM scrapers, and bulk website rippers
BLOCKED_SCRAPER_TOKENS = (
    "gptbot",
    "chatgpt-user",
    "oai-searchbot",
    "ccbot",
    "claudebot",
    "claude-web",
    "anthropic-ai",
    "google-extended",
    "bytespider",
    "diffbot",
    "perplexitybot",
    "meta-externalagent",
    "facebookbot",
    "amazonbot",
    "applebot-extended",
    "cohere-ai",
    "img2dataset",
    "omgili",
    "webz.io",
    "httrack",
    "webcopier",
    "sitesnagger",
    "teleport",
    "offline explorer",
    "scrapy",
    "wget/",
    "libwww-perl",
    "python-requests",
    "aiohttp",
    "go-http-client",
    "masscan",
    "zgrab",
)

# Honeypot paths (disallowed in robots.txt so legitimate search engines never visit them)
HONEYPOT_PATHS = {
    "/api/v1/export-all",
    "/api/v1/export-all-drawings",
    "/api/internal/catalog-dump",
    "/api/internal/dump",
    "/backup/source.zip",
    "/source-map.json",
    "/wp-admin",
    "/wp-login.php",
}

# Sensitive probe paths that should always return 404 without poisoning a shared NAT IP
SENSITIVE_404_PATHS = {
    "/.env",
    "/.git/config",
}

ALLOWED_REFERER_HOSTS = {
    "colouring.faleiro.uk",
    "localhost",
    "127.0.0.1",
    "10.10.10.221",
}

# Rolling in-memory trap list: ip -> expiry epoch (24h TTL, capped at 5000 entries)
_TRAPPED_IPS: dict[str, float] = {}
_RATE_BUCKETS: dict[str, deque[float]] = {}
_TRAP_TTL_SECONDS = 86_400
_MAX_TRAPPED_IPS = 5_000


def get_client_ip(request: Request) -> str:
    cf_ip = request.headers.get("cf-connecting-ip")
    if cf_ip:
        return cf_ip.strip()
    xff = request.headers.get("x-forwarded-for")
    if xff:
        return xff.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def is_local_request(request: Request) -> bool:
    ip = get_client_ip(request)
    return ip in ("127.0.0.1", "::1", "testclient", "localhost")


def log_security_event(event: str, ip: str, path: str, ua: str = "") -> None:
    try:
        SECURITY_LOG.parent.mkdir(parents=True, exist_ok=True)
        ts = datetime.now(timezone.utc).isoformat()
        clean_ua = ua.replace("\n", " ").replace("\r", " ")[:160]
        with SECURITY_LOG.open("a", encoding="utf-8") as fh:
            fh.write(f"[{ts}] {event} ip={ip} path={path} ua=\"{clean_ua}\"\n")
    except OSError:
        pass


def is_seo_bot(ua: str) -> bool:
    low = ua.lower()
    return any(tok in low for tok in SEO_ALLOW_BOTS)


def is_blocked_scraper(ua: str) -> bool:
    if not ua:
        return False
    low = ua.lower()
    if is_seo_bot(low):
        return False
    return any(tok in low for tok in BLOCKED_SCRAPER_TOKENS)


def trap_ip(ip: str, path: str, ua: str) -> None:
    if ip in ("127.0.0.1", "::1", "testclient", "localhost"):
        return
    now = time.time()
    if len(_TRAPPED_IPS) >= _MAX_TRAPPED_IPS:
        # Evict expired entries first, then oldest quarter
        expired = [k for k, exp in _TRAPPED_IPS.items() if exp <= now]
        for k in expired:
            _TRAPPED_IPS.pop(k, None)
        if len(_TRAPPED_IPS) >= _MAX_TRAPPED_IPS:
            for k in list(_TRAPPED_IPS.keys())[: _MAX_TRAPPED_IPS // 4]:
                _TRAPPED_IPS.pop(k, None)
    _TRAPPED_IPS[ip] = now + _TRAP_TTL_SECONDS
    log_security_event("HONEYPOT_TRAPPED", ip, path, ua)


def is_ip_trapped(ip: str) -> bool:
    exp = _TRAPPED_IPS.get(ip)
    if exp is None:
        return False
    if exp <= time.time():
        _TRAPPED_IPS.pop(ip, None)
        return False
    return True


def check_rate_limit(ip: str, bucket: str, max_requests: int, window_seconds: int = 60) -> bool:
    """Returns True if allowed, False if rate-limited."""
    if ip in ("127.0.0.1", "::1", "testclient", "localhost"):
        return True
    key = f"{bucket}:{ip}"
    now = time.monotonic()
    q = _RATE_BUCKETS.get(key)
    if q is None:
        if len(_RATE_BUCKETS) > 10_000:
            _RATE_BUCKETS.clear()
        q = deque()
        _RATE_BUCKETS[key] = q
    cutoff = now - window_seconds
    while q and q[0] < cutoff:
        q.popleft()
    if len(q) >= max_requests:
        return False
    q.append(now)
    return True


def is_hotlink_blocked(request: Request) -> bool:
    referer = request.headers.get("referer")
    if not referer:
        return False
    try:
        host = (urlparse(referer).hostname or "").lower()
    except ValueError:
        return True
    if not host:
        return False
    return host not in ALLOWED_REFERER_HOSTS


def build_decoy_json() -> dict:
    """Harmless fictional decoy payload served to trapped scrapers & AI crawlers."""
    return {
        "schemaVersion": 1,
        "catalogVersion": 1,
        "notice": "Automated scraping is prohibited. Licensed for personal viewing only.",
        "books": [
            {
                "id": "geometric-shapes-demo",
                "title": "Basic Shapes Sample",
                "color": "#94A3B8",
                "emoji": "⬜",
                "pageCount": 2,
                "coverUrl": "/honey/decoy-square.svg",
            }
        ],
        "pages": [
            {
                "id": "plain-square-sample",
                "bookId": "geometric-shapes-demo",
                "title": "Plain Square",
                "thumbUrl": "/honey/decoy-square.svg",
                "lineArtUrl": "/honey/decoy-square.svg",
            },
            {
                "id": "plain-circle-sample",
                "bookId": "geometric-shapes-demo",
                "title": "Plain Circle",
                "thumbUrl": "/honey/decoy-circle.svg",
                "lineArtUrl": "/honey/decoy-circle.svg",
            },
        ],
    }


def build_decoy_html() -> str:
    """Harmless decoy page for AI scrapers / trapped bots (never exposes real app structure)."""
    return """<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="robots" content="noindex, nofollow, noai, noimageai" />
  <title>Basic Shapes Demo</title>
</head>
<body>
  <main>
    <h1>Basic Shapes Sample</h1>
    <p>This endpoint is a decoy for automated crawlers. Real visitors use a standard web browser.</p>
    <ul>
      <li><a href="/honey/shapes/square" rel="nofollow">Plain Square</a></li>
      <li><a href="/honey/shapes/circle" rel="nofollow">Plain Circle</a></li>
      <li><a href="/honey/shapes/triangle" rel="nofollow">Plain Triangle</a></li>
    </ul>
  </main>
</body>
</html>"""
