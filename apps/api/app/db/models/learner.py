"""learner_profile and consent (MASTER_PLAN J.1, migration 0002).

Data minimisation: no name, phone, birth date or address is ever stored. The 18+ answer given at
sign-in is not stored at all.
"""

import uuid
from datetime import date, datetime

from sqlalchemy import Boolean, CheckConstraint, Date, ForeignKey, Integer, Text, text
from sqlalchemy.dialects.postgresql import TIMESTAMP, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base

CONSENT_KINDS = ("terms", "ai_processing_overseas", "research_use", "marketing")


class LearnerProfile(Base):
    __tablename__ = "learner_profile"
    __table_args__ = (
        CheckConstraint("exam_format in ('TOPIK_II_PBT')", name="ck_learner_profile_exam_format"),
        CheckConstraint(
            "target_writing between 0 and 100", name="ck_learner_profile_target_writing"
        ),
        CheckConstraint(
            "minutes_per_day between 10 and 240", name="ck_learner_profile_minutes_per_day"
        ),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("app_user.id", ondelete="CASCADE"), primary_key=True
    )
    exam_format: Mapped[str] = mapped_column(
        Text, nullable=False, server_default=text("'TOPIK_II_PBT'")
    )
    exam_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    target_writing: Mapped[int | None] = mapped_column(Integer, nullable=True)
    minutes_per_day: Mapped[int | None] = mapped_column(Integer, nullable=True)
    ui_language: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("'en'"))
    diagnostic_step: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), nullable=False, server_default=text("now()")
    )
    updated_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), nullable=False, server_default=text("now()")
    )


class Consent(Base):
    """Append-only: rows are never updated or deleted by the app. The latest row per kind wins."""

    __tablename__ = "consent"
    __table_args__ = (
        CheckConstraint(
            "kind in ('terms', 'ai_processing_overseas', 'research_use', 'marketing')",
            name="ck_consent_kind",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("app_user.id", ondelete="CASCADE"), nullable=False
    )
    kind: Mapped[str] = mapped_column(Text, nullable=False)
    version: Mapped[str] = mapped_column(Text, nullable=False)
    granted: Mapped[bool] = mapped_column(Boolean, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True), nullable=False, server_default=text("now()")
    )
