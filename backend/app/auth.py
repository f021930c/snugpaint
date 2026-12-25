import hashlib
import hmac
import time
from typing import Dict, List

from fastapi import HTTPException, Request, Response

from .config import ADMIN_PASSWORD, SESSION_SECRET

COOKIE_NAME = "colouring_admin_session"
SESSION_TTL_SECONDS = 60 * 60 * 12  # 12 hours

# Simple in-memory login rate limiter (max 8 attempts / 5 min per IP)
_attempts: Dict[str, List[float]] = {}


def _sign(payload: str) -> str:
    return hmac.new(SESSION_SECRET.encode("utf-8"), payload.encode("utf-8"), hashlib.sha256).hexdigest()


def create_session_token() -> str:
    exp = str(int(time.time()) + SESSION_TTL_SECONDS)
    return f"{exp}.{_sign(exp)}"


def verify_session_token(token: str) -> bool:
    if not token or "." not in token:
        return False
    exp_str, sig = token.split(".", 1)
    if not exp_str.isdigit():
        return False
    if int(exp_str) < int(time.time()):
        return False
    expected = _sign(exp_str)
    return hmac.compare_digest(sig, expected)


def check_password(ip: str, password: str) -> bool:
    now = time.time()
    recent = [t for t in _attempts.get(ip, []) if now - t < 300]
    if len(recent) >= 8:
        raise HTTPException(status_code=429, detail="Too many login attempts. Please wait a few minutes.")
    if hmac.compare_digest(password, ADMIN_PASSWORD):
        _attempts[ip] = []
        return True
    recent.append(now)
    _attempts[ip] = recent
    return False


def set_session_cookie(response: Response) -> None:
    response.set_cookie(
        key=COOKIE_NAME,
        value=create_session_token(),
        httponly=True,
        samesite="lax",
        max_age=SESSION_TTL_SECONDS,
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(key=COOKIE_NAME, path="/")


def require_admin(request: Request) -> None:
    token = request.cookies.get(COOKIE_NAME, "")
    if not verify_session_token(token):
        raise HTTPException(status_code=401, detail="Admin authentication required")
