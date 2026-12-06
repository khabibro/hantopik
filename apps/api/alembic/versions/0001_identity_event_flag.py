"""identity, event, flag (MASTER_PLAN J.1)

Revision ID: 0001
Revises:
Create Date: 2026-12-06

Hand-written. Equivalent to:

    create extension if not exists citext;
    create table app_user (id uuid primary key, auth_sub text unique not null,
      email citext unique not null,
      role text not null default 'learner' check (role in ('learner','reviewer','admin')),
      created_at timestamptz not null default now(), deleted_at timestamptz);
    create table event (id bigserial primary key,
      user_id uuid references app_user on delete set null, name text not null,
      props jsonb not null default '{}', created_at timestamptz not null default now());
    create index on event(name, created_at);
    create table flag (key text primary key, value jsonb not null);
    insert into flag(key, value) values ('scores_numeric', 'false');

app_user.id has no server default: UUIDs are generated in Python (uuid4).
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql as pg

revision: str = "0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("create extension if not exists citext")

    op.create_table(
        "app_user",
        sa.Column("id", pg.UUID(as_uuid=True), primary_key=True),
        sa.Column("auth_sub", sa.Text(), nullable=False, unique=True),
        sa.Column("email", pg.CITEXT(), nullable=False, unique=True),
        sa.Column("role", sa.Text(), nullable=False, server_default=sa.text("'learner'")),
        sa.Column(
            "created_at",
            pg.TIMESTAMP(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column("deleted_at", pg.TIMESTAMP(timezone=True), nullable=True),
        sa.CheckConstraint("role in ('learner', 'reviewer', 'admin')", name="ck_app_user_role"),
    )

    op.create_table(
        "event",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),  # bigserial
        sa.Column(
            "user_id",
            pg.UUID(as_uuid=True),
            sa.ForeignKey("app_user.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("props", pg.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column(
            "created_at",
            pg.TIMESTAMP(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )
    op.create_index("ix_event_name_created_at", "event", ["name", "created_at"])

    op.create_table(
        "flag",
        sa.Column("key", sa.Text(), primary_key=True),
        sa.Column("value", pg.JSONB(), nullable=False),
    )
    op.execute("insert into flag (key, value) values ('scores_numeric', 'false')")


def downgrade() -> None:
    # Reverse order. The citext extension stays: later migrations rely on it.
    op.drop_table("flag")
    op.drop_index("ix_event_name_created_at", table_name="event")
    op.drop_table("event")
    op.drop_table("app_user")
