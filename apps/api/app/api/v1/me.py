"""The signed-in learner: GET /me, PUT /me/profile, POST /me/consents.

Every route acts on the user from the access token. None takes a user id.
"""

import uuid
from datetime import date, datetime
from typing import Any, Literal

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert

from app.auth.consent import latest_consents
from app.auth.deps import CurrentUser
from app.core.deps import DbDep
from app.db.models import Consent, Flag, LearnerProfile

router = APIRouter(prefix="/me", tags=["me"])

ConsentKind = Literal["terms", "ai_processing_overseas", "research_use", "marketing"]


class UserOut(BaseModel):
    id: uuid.UUID
    email: str
    role: str


class ProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    exam_format: str
    exam_date: date | None
    target_writing: int | None
    minutes_per_day: int | None
    ui_language: str
    diagnostic_step: str | None
    created_at: datetime
    updated_at: datetime


class ConsentState(BaseModel):
    version: str
    granted: bool
    created_at: datetime


class MeOut(BaseModel):
    user: UserOut
    profile: ProfileOut | None
    consents: dict[str, ConsentState]
    flags: dict[str, Any]


class ProfileUpdate(BaseModel):
    """Partial update; omitted fields keep their value. exam_format is fixed (not accepted)."""

    model_config = ConfigDict(extra="forbid")

    exam_date: date | None = None
    target_writing: int | None = Field(default=None, ge=0, le=100)
    minutes_per_day: int | None = Field(default=None, ge=10, le=240)
    ui_language: Literal["en", "ko"] = "en"


class ConsentIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: ConsentKind
    version: str = Field(min_length=1, max_length=64)
    granted: bool


class ConsentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    kind: str
    version: str
    granted: bool
    created_at: datetime


@router.get("", response_model=MeOut)
def get_me(user: CurrentUser, db: DbDep) -> MeOut:
    profile = db.get(LearnerProfile, user.id)
    consents = latest_consents(db, user.id)
    flags = {f.key: f.value for f in db.scalars(select(Flag).order_by(Flag.key))}
    return MeOut(
        user=UserOut(id=user.id, email=user.email, role=user.role),
        profile=ProfileOut.model_validate(profile) if profile else None,
        consents={
            kind: ConsentState(version=c.version, granted=c.granted, created_at=c.created_at)
            for kind, c in consents.items()
        },
        flags=flags,
    )


@router.put("/profile", response_model=ProfileOut)
def put_profile(body: ProfileUpdate, user: CurrentUser, db: DbDep) -> ProfileOut:
    values = body.model_dump(exclude_unset=True)
    stmt = insert(LearnerProfile).values(user_id=user.id, **values)
    stmt = stmt.on_conflict_do_update(
        index_elements=[LearnerProfile.user_id],
        set_={**values, "updated_at": func.now()},
    )
    db.execute(stmt)
    db.commit()
    # TODO(P2.6): a profile change triggers a plan recompute.
    profile = db.get(LearnerProfile, user.id, populate_existing=True)
    return ProfileOut.model_validate(profile)


@router.post("/consents", status_code=201, response_model=ConsentOut)
def post_consent(body: ConsentIn, user: CurrentUser, db: DbDep) -> ConsentOut:
    """Append-only: every post adds a row; nothing is updated or deleted."""
    row = Consent(user_id=user.id, kind=body.kind, version=body.version, granted=body.granted)
    db.add(row)
    db.commit()
    db.refresh(row)
    return ConsentOut.model_validate(row)
