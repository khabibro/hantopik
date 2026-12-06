"""Auth dependencies: current_user() and require_consents(*kinds).

The user id ALWAYS comes from the access token; no route takes a user id.
"""

from collections.abc import Callable
from typing import Annotated

from fastapi import Depends, Request

from app.auth.consent import REQUIRED_FOR_WRITING, missing_consents
from app.auth.cookies import ACCESS_COOKIE, CSRF_HEADER, CSRF_VALUE
from app.auth.tokens import InvalidAccessTokenError, decode_access_token
from app.core.deps import DbDep, SettingsDep
from app.core.errors import ApiError
from app.db.models import AppUser

__all__ = ["REQUIRED_FOR_WRITING", "CurrentUser", "current_user", "require_consents"]

SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})


def unauthenticated() -> ApiError:
    return ApiError(401, "unauthenticated", "Sign in to continue")


def check_csrf(request: Request) -> None:
    """D-008: state-changing requests that rely on a session cookie must carry the header."""
    if request.method not in SAFE_METHODS and request.headers.get(CSRF_HEADER) != CSRF_VALUE:
        raise ApiError(403, "csrf", f"Missing {CSRF_HEADER} header")


def _access_token(request: Request) -> tuple[str, bool] | None:
    """(token, came_from_cookie). A Bearer header wins over the cookie."""
    auth = request.headers.get("Authorization")
    if auth is not None:
        scheme, _, token = auth.partition(" ")
        if scheme.lower() != "bearer" or not token.strip():
            raise unauthenticated()
        return token.strip(), False
    cookie = request.cookies.get(ACCESS_COOKIE)
    return (cookie, True) if cookie else None


def current_user(request: Request, db: DbDep, settings: SettingsDep) -> AppUser:
    found = _access_token(request)
    if found is None:
        raise unauthenticated()
    token, via_cookie = found
    if via_cookie:
        check_csrf(request)
    try:
        user_id = decode_access_token(token, settings.jwt_key)
    except InvalidAccessTokenError:
        raise unauthenticated() from None
    user = db.get(AppUser, user_id)
    if user is None or user.deleted_at is not None:
        raise unauthenticated()
    return user


CurrentUser = Annotated[AppUser, Depends(current_user)]


def require_consents(*kinds: str) -> Callable[..., AppUser]:
    """Dependency factory: 403 consent_required (details.missing) unless every kind is granted."""

    def dependency(user: CurrentUser, db: DbDep) -> AppUser:
        missing = missing_consents(db, user.id, kinds)
        if missing:
            raise ApiError(403, "consent_required", "Consent is required", {"missing": missing})
        return user

    return dependency
