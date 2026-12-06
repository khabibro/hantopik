"""Token primitives (D-007).

- Magic-link and refresh tokens: 32 random bytes (URL-safe base64), stored only as SHA-256 hex.
- Access tokens: JWT, HS256, 1 hour, signed with JWT_SECRET.
"""

import hashlib
import secrets
import uuid
from datetime import UTC, datetime, timedelta

import jwt

MAGIC_LINK_TTL = timedelta(minutes=15)
ACCESS_TTL = timedelta(hours=1)
REFRESH_TTL = timedelta(days=30)

JWT_ALGORITHM = "HS256"
JWT_ISSUER = "hantopik"
ACCESS_TOKEN_TYPE = "access"  # noqa: S105  (a claim value, not a password)


def new_token() -> str:
    """32 random bytes, URL-safe. Sent once; only its hash is stored."""
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def utcnow() -> datetime:
    return datetime.now(UTC)


def encode_access_token(
    user_id: uuid.UUID, key: str, *, now: datetime | None = None, ttl: timedelta = ACCESS_TTL
) -> str:
    issued = now or utcnow()
    claims = {
        "sub": str(user_id),
        "typ": ACCESS_TOKEN_TYPE,
        "iss": JWT_ISSUER,
        "iat": issued,
        "exp": issued + ttl,
    }
    return jwt.encode(claims, key, algorithm=JWT_ALGORITHM)


class InvalidAccessTokenError(Exception):
    pass


def decode_access_token(token: str, key: str) -> uuid.UUID:
    """Return the user id, or raise InvalidAccessTokenError (bad signature, expired, ...)."""
    try:
        claims = jwt.decode(
            token,
            key,
            algorithms=[JWT_ALGORITHM],
            issuer=JWT_ISSUER,
            options={"require": ["exp", "iat", "sub", "iss"]},
        )
        if claims.get("typ") != ACCESS_TOKEN_TYPE:
            raise InvalidAccessTokenError("wrong token type")
        return uuid.UUID(str(claims["sub"]))
    except (jwt.PyJWTError, ValueError) as exc:
        raise InvalidAccessTokenError(str(exc)) from exc
