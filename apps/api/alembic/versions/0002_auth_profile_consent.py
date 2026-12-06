"""learner_profile, consent (MASTER_PLAN J.1) and auth tables (D-007, D-009)

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-06

Hand-written. Equivalent to:

    create table learner_profile (user_id uuid primary key references app_user on delete cascade,
      exam_format text not null default 'TOPIK_II_PBT' check (exam_format in ('TOPIK_II_PBT')),
      exam_date date, target_writing int check (target_writing between 0 and 100),
      minutes_per_day int check (minutes_per_day between 10 and 240),
      ui_language text not null default 'en', diagnostic_step text,
      created_at timestamptz not null default now(), updated_at timestamptz not null default now());
    create table consent (id uuid primary key,
      user_id uuid not null references app_user on delete cascade,
      kind text not null
        check (kind in ('terms','ai_processing_overseas','research_use','marketing')),
      version text not null, granted boolean not null,
      created_at timestamptz not null default now());
    create table magic_link (id uuid primary key, email citext not null,
      token_hash text unique not null, expires_at timestamptz not null, used_at timestamptz,
      created_at timestamptz not null default now());
    create index on magic_link (email, created_at);
    create table refresh_token (id uuid primary key,
      user_id uuid not null references app_user on delete cascade,
      token_hash text unique not null, family_id uuid not null, expires_at timestamptz not null,
      revoked_at timestamptz, created_at timestamptz not null default now());
    create table dev_outbox (id bigserial primary key, email citext not null, subject text not null,
      body text not null, created_at timestamptz not null default now());

UUIDs are generated in Python (uuid4); no server defaults on id columns.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql as pg

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _created_at() -> sa.Column[object]:
    return sa.Column(
        "created_at",
        pg.TIMESTAMP(timezone=True),
        nullable=False,
        server_default=sa.text("now()"),
    )


def _user_fk(*, primary_key: bool = False) -> sa.Column[object]:
    return sa.Column(
        "user_id",
        pg.UUID(as_uuid=True),
        sa.ForeignKey("app_user.id", ondelete="CASCADE"),
        nullable=False,
        primary_key=primary_key,
    )


def upgrade() -> None:
    op.create_table(
        "learner_profile",
        _user_fk(primary_key=True),
        sa.Column(
            "exam_format", sa.Text(), nullable=False, server_default=sa.text("'TOPIK_II_PBT'")
        ),
        sa.Column("exam_date", sa.Date(), nullable=True),
        sa.Column("target_writing", sa.Integer(), nullable=True),
        sa.Column("minutes_per_day", sa.Integer(), nullable=True),
        sa.Column("ui_language", sa.Text(), nullable=False, server_default=sa.text("'en'")),
        sa.Column("diagnostic_step", sa.Text(), nullable=True),
        _created_at(),
        sa.Column(
            "updated_at",
            pg.TIMESTAMP(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.CheckConstraint(
            "exam_format in ('TOPIK_II_PBT')", name="ck_learner_profile_exam_format"
        ),
        sa.CheckConstraint(
            "target_writing between 0 and 100", name="ck_learner_profile_target_writing"
        ),
        sa.CheckConstraint(
            "minutes_per_day between 10 and 240", name="ck_learner_profile_minutes_per_day"
        ),
    )

    op.create_table(
        "consent",
        sa.Column("id", pg.UUID(as_uuid=True), primary_key=True),
        _user_fk(),
        sa.Column("kind", sa.Text(), nullable=False),
        sa.Column("version", sa.Text(), nullable=False),
        sa.Column("granted", sa.Boolean(), nullable=False),
        _created_at(),
        sa.CheckConstraint(
            "kind in ('terms', 'ai_processing_overseas', 'research_use', 'marketing')",
            name="ck_consent_kind",
        ),
    )

    op.create_table(
        "magic_link",
        sa.Column("id", pg.UUID(as_uuid=True), primary_key=True),
        sa.Column("email", pg.CITEXT(), nullable=False),
        sa.Column("token_hash", sa.Text(), nullable=False),
        sa.Column("expires_at", pg.TIMESTAMP(timezone=True), nullable=False),
        sa.Column("used_at", pg.TIMESTAMP(timezone=True), nullable=True),
        _created_at(),
        sa.UniqueConstraint("token_hash", name="uq_magic_link_token_hash"),
    )
    op.create_index("ix_magic_link_email_created_at", "magic_link", ["email", "created_at"])

    op.create_table(
        "refresh_token",
        sa.Column("id", pg.UUID(as_uuid=True), primary_key=True),
        _user_fk(),
        sa.Column("token_hash", sa.Text(), nullable=False),
        sa.Column("family_id", pg.UUID(as_uuid=True), nullable=False),
        sa.Column("expires_at", pg.TIMESTAMP(timezone=True), nullable=False),
        sa.Column("revoked_at", pg.TIMESTAMP(timezone=True), nullable=True),
        _created_at(),
        sa.UniqueConstraint("token_hash", name="uq_refresh_token_token_hash"),
    )

    op.create_table(
        "dev_outbox",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),  # bigserial
        sa.Column("email", pg.CITEXT(), nullable=False),
        sa.Column("subject", sa.Text(), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        _created_at(),
    )


def downgrade() -> None:
    # 0002 tables only, in reverse order. 0001 tables and citext stay.
    op.drop_table("dev_outbox")
    op.drop_table("refresh_token")
    op.drop_index("ix_magic_link_email_created_at", table_name="magic_link")
    op.drop_table("magic_link")
    op.drop_table("consent")
    op.drop_table("learner_profile")
