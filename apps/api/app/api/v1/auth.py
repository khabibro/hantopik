"""Magic-link sign-in, refresh rotation, logout (D-007, D-008, D-009)."""

import re
import uuid
from datetime import timedelta
from typing import Literal

from fastapi import APIRouter, Request, Response
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.auth.consent import missing_consents
from app.auth.cookies import (
    ACCESS_COOKIE,
    REFRESH_COOKIE,
    clear_session_cookies,
    set_session_cookies,
)
from app.auth.deps import check_csrf, unauthenticated
from app.auth.email import get_email_sender, magic_link_email
from app.auth.tokens import (
    MAGIC_LINK_TTL,
    REFRESH_TTL,
    encode_access_token,
    hash_token,
    new_token,
    utcnow,
)
from app.core.config import Settings
from app.core.deps import DbDep, SettingsDep
from app.core.errors import ApiError
from app.core.events import record_event
from app.db.models import AppUser, LearnerProfile, MagicLink, RefreshToken

router = APIRouter(prefix="/auth", tags=["auth"])

MAGIC_LINKS_PER_HOUR = 5
# Deliberately loose: the link itself proves the address. Rejects only obvious non-addresses.
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class MagicLinkRequest(BaseModel):
    email: str = Field(max_length=254)
    age_18_plus: bool

    @field_validator("email")
    @classmethod
    def _email(cls, value: str) -> str:
        value = value.strip().lower()
        if not EMAIL_RE.fullmatch(value):
            raise ValueError("Enter a valid email address")
        return value


class Sent(BaseModel):
    status: Literal["sent"] = "sent"


class VerifyRequest(BaseModel):
    token: str = Field(min_length=1, max_length=256)


class UserOut(BaseModel):
    id: uuid.UUID
    email: str
    role: str


class VerifyOut(BaseModel):
    user: UserOut
    has_profile: bool
    has_required_consents: bool


class StatusOut(BaseModel):
    status: str


@router.post("/magic-link", status_code=202, response_model=Sent)
def request_magic_link(body: MagicLinkRequest, db: DbDep, settings: SettingsDep) -> Sent:
    """Always 202 when accepted, whether or not an account exists (no enumeration)."""
    if not body.age_18_plus:
        raise ApiError(422, "age_required", "You must be 18 or older to use HanTopik")

    recent = db.scalar(
        select(func.count())
        .select_from(MagicLink)
        .where(
            MagicLink.email == body.email,
            MagicLink.created_at > func.now() - timedelta(hours=1),
        )
    )
    if (recent or 0) >= MAGIC_LINKS_PER_HOUR:
        raise ApiError(429, "rate_limited", "Too many sign-in links. Try again later.")

    token = new_token()
    db.add(
        MagicLink(
            email=body.email,
            token_hash=hash_token(token),
            expires_at=utcnow() + MAGIC_LINK_TTL,
        )
    )
    link = f"{settings.web_base_url.rstrip('/')}/auth/callback?token={token}"
    subject, text = magic_link_email(link)
    get_email_sender(settings, db).send(to=body.email, subject=subject, body=text)
    record_event(db, "signin_requested")  # no email in props (data minimisation)
    db.commit()
    return Sent()


def _issue_session(
    db: Session,
    response: Response,
    settings: Settings,
    user_id: uuid.UUID,
    family_id: uuid.UUID | None = None,
) -> None:
    refresh = new_token()
    db.add(
        RefreshToken(
            user_id=user_id,
            token_hash=hash_token(refresh),
            family_id=family_id or uuid.uuid4(),
            expires_at=utcnow() + REFRESH_TTL,
        )
    )
    access = encode_access_token(user_id, settings.jwt_key)
    set_session_cookies(response, settings, access, refresh)


@router.post("/verify", response_model=VerifyOut)
def verify(body: VerifyRequest, response: Response, db: DbDep, settings: SettingsDep) -> VerifyOut:
    link = db.scalar(
        select(MagicLink).where(MagicLink.token_hash == hash_token(body.token)).with_for_update()
    )
    if link is None:
        raise ApiError(400, "link_invalid", "This sign-in link is not valid")
    # The holder of the link received it by email, so returning the address leaks nothing new;
    # the web app uses it to prefill the resend form (AC3).
    if link.used_at is not None:
        raise ApiError(409, "link_used", "This link was already used", {"email": link.email})
    if link.expires_at <= utcnow():
        raise ApiError(410, "link_expired", "This link has expired", {"email": link.email})

    link.used_at = utcnow()
    user = db.scalar(select(AppUser).where(AppUser.email == link.email))
    new_user = user is None
    if user is None:
        # Accounts are created on first verify, never on request.
        user_id = uuid.uuid4()
        user = AppUser(id=user_id, auth_sub=f"email:{user_id}", email=link.email)
        db.add(user)
        db.flush()
    elif user.deleted_at is not None:
        db.commit()  # the link is spent either way
        raise ApiError(403, "account_deleted", "This account was deleted")

    _issue_session(db, response, settings, user.id)
    record_event(db, "signin_verified", user.id, {"new_user": new_user})
    db.commit()
    db.refresh(user)
    return VerifyOut(
        user=UserOut(id=user.id, email=user.email, role=user.role),
        has_profile=db.get(LearnerProfile, user.id) is not None,
        has_required_consents=not missing_consents(db, user.id),
    )


def _revoke_family(db: Session, family_id: uuid.UUID) -> None:
    db.execute(
        update(RefreshToken)
        .where(RefreshToken.family_id == family_id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=func.now())
    )


@router.post("/refresh", response_model=StatusOut)
def refresh(request: Request, response: Response, db: DbDep, settings: SettingsDep) -> StatusOut:
    """Rotate: the presented refresh token is revoked and a new pair is issued (same family).

    Presenting an already-rotated token revokes the whole family (reuse detection).
    """
    token = request.cookies.get(REFRESH_COOKIE)
    if not token:
        raise unauthenticated()
    check_csrf(request)
    row = db.scalar(
        select(RefreshToken).where(RefreshToken.token_hash == hash_token(token)).with_for_update()
    )
    if row is None:
        raise unauthenticated()
    if row.revoked_at is not None:
        _revoke_family(db, row.family_id)
        record_event(db, "refresh_reuse_detected", row.user_id)
        db.commit()
        raise ApiError(401, "refresh_reused", "Session ended. Sign in again.")
    if row.expires_at <= utcnow():
        raise unauthenticated()
    user = db.get(AppUser, row.user_id)
    if user is None or user.deleted_at is not None:
        raise unauthenticated()

    row.revoked_at = utcnow()
    _issue_session(db, response, settings, row.user_id, family_id=row.family_id)
    db.commit()
    return StatusOut(status="refreshed")


@router.post("/logout", response_model=StatusOut)
def logout(request: Request, response: Response, db: DbDep, settings: SettingsDep) -> StatusOut:
    """Revokes the refresh-token family and clears the cookies. Idempotent.

    The current access JWT stays valid until it expires (at most 1 h); its cookie is cleared.
    """
    token = request.cookies.get(REFRESH_COOKIE)
    if token or request.cookies.get(ACCESS_COOKIE):
        check_csrf(request)
    if token:
        row = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_token(token)))
        if row is not None:
            _revoke_family(db, row.family_id)
            record_event(db, "signout", row.user_id)
            db.commit()
    clear_session_cookies(response, settings)
    return StatusOut(status="signed_out")
