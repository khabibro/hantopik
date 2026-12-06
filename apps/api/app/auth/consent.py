"""Consent lookups. The consent table is append-only; the latest row per kind is in force."""

import uuid

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import distinct_on
from sqlalchemy.orm import Session

from app.db.models import Consent

# Consents needed before an essay may be sent for AI feedback (P2.3+).
REQUIRED_FOR_WRITING: tuple[str, ...] = ("terms", "ai_processing_overseas")


def latest_consents(db: Session, user_id: uuid.UUID) -> dict[str, Consent]:
    rows = db.scalars(
        select(Consent)
        .where(Consent.user_id == user_id)
        .ext(distinct_on(Consent.kind))
        .order_by(Consent.kind, Consent.created_at.desc())
    )
    return {row.kind: row for row in rows}


def missing_consents(
    db: Session, user_id: uuid.UUID, kinds: tuple[str, ...] = REQUIRED_FOR_WRITING
) -> list[str]:
    """Kinds whose latest row is absent or not granted (granted=false never counts)."""
    latest = latest_consents(db, user_id)
    return [k for k in kinds if not (k in latest and latest[k].granted)]
