"""Server-side password check and signed session tokens.

The password lives only on the server (APP_PASSWORD). The browser trades it
for a short-lived token at POST /login and sends that token as
`Authorization: Bearer <token>` on every other request.
"""

import base64
import hashlib
import hmac
import os
import secrets
import threading
import time
from collections import defaultdict, deque

from fastapi import Header, HTTPException, Request

APP_PASSWORD = os.getenv("APP_PASSWORD", "")

# Signing key for tokens. Set SESSION_SECRET in production so tokens survive
# restarts; without it a random key is used and users log in again after a
# restart or redeploy.
_SECRET = (os.getenv("SESSION_SECRET") or secrets.token_hex(32)).encode()

TOKEN_TTL = int(os.getenv("SESSION_TTL_SECONDS", str(12 * 3600)))

# Brute-force limit on /login: attempts per client IP per window.
_MAX_ATTEMPTS = 10
_WINDOW = 300
_attempts: dict[str, deque] = defaultdict(deque)
_attempts_lock = threading.Lock()


def _sign(payload: bytes) -> str:
    mac = hmac.new(_SECRET, payload, hashlib.sha256).digest()
    return base64.urlsafe_b64encode(mac).decode().rstrip("=")


def issue_token() -> str:
    expires = str(int(time.time()) + TOKEN_TTL).encode()
    return f"{expires.decode()}.{_sign(expires)}"


def verify_token(token: str) -> bool:
    try:
        expires, sig = token.split(".", 1)
    except ValueError:
        return False
    if not hmac.compare_digest(sig, _sign(expires.encode())):
        return False
    return expires.isdigit() and int(expires) > time.time()


def _client_ip(request: Request) -> str:
    # Render and Netlify sit behind a proxy that sets X-Forwarded-For.
    fwd = request.headers.get("x-forwarded-for", "")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def check_login(request: Request, password: str) -> str:
    """Return a token if the password is right, else raise 401/429/503."""
    if not APP_PASSWORD:
        raise HTTPException(503, "Server has no APP_PASSWORD configured")

    ip = _client_ip(request)
    now = time.time()
    with _attempts_lock:
        q = _attempts[ip]
        while q and q[0] < now - _WINDOW:
            q.popleft()
        if len(q) >= _MAX_ATTEMPTS:
            raise HTTPException(429, "Too many attempts. Try again in a few minutes.")
        q.append(now)

    if not hmac.compare_digest(password.encode(), APP_PASSWORD.encode()):
        raise HTTPException(401, "Incorrect password")

    with _attempts_lock:
        _attempts.pop(ip, None)
    return issue_token()


def require_auth(authorization: str = Header(default="")) -> None:
    """FastAPI dependency: reject the request unless it carries a valid token."""
    if not APP_PASSWORD:
        raise HTTPException(503, "Server has no APP_PASSWORD configured")
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not verify_token(token.strip()):
        raise HTTPException(401, "Not authenticated", headers={"WWW-Authenticate": "Bearer"})
