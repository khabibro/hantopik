"""Session cookies (D-008): first-party via the Next.js rewrite, httpOnly, sameSite=lax."""

from fastapi import Response

from app.auth.tokens import ACCESS_TTL, REFRESH_TTL
from app.core.config import Settings

ACCESS_COOKIE = "ht_access"
REFRESH_COOKIE = "ht_refresh"
CSRF_HEADER = "X-Requested-With"
CSRF_VALUE = "hantopik"


def set_session_cookies(response: Response, settings: Settings, access: str, refresh: str) -> None:
    for name, value, ttl in (
        (ACCESS_COOKIE, access, ACCESS_TTL),
        (REFRESH_COOKIE, refresh, REFRESH_TTL),
    ):
        response.set_cookie(
            name,
            value,
            max_age=int(ttl.total_seconds()),
            path="/",
            httponly=True,
            samesite="lax",
            secure=settings.cookie_secure,
        )


def clear_session_cookies(response: Response, settings: Settings) -> None:
    for name in (ACCESS_COOKIE, REFRESH_COOKIE):
        response.delete_cookie(
            name, path="/", httponly=True, samesite="lax", secure=settings.cookie_secure
        )
