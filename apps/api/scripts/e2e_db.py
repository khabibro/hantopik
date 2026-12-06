"""Helpers for the Playwright e2e run (apps/web/playwright.config.ts). Test databases only.

    uv run python scripts/e2e_db.py prepare            # create DATABASE_URL's database if missing
    uv run python scripts/e2e_db.py expire-links EMAIL # make EMAIL's magic links expired (AC3)

Refuses any database whose name does not end in "_test".
"""

import os
import re
import sys

from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url


def _url() -> str:
    url = os.environ.get("DATABASE_URL", "")
    name = make_url(url).database or ""
    if not re.fullmatch(r"[a-z0-9_]+_test", name):
        sys.exit(f"e2e_db: DATABASE_URL must name a *_test database (got {name!r})")
    return url


def prepare() -> None:
    url = make_url(_url())
    admin = create_engine(url.set(database="postgres"), isolation_level="AUTOCOMMIT")
    with admin.connect() as conn:
        exists = conn.execute(
            text("select 1 from pg_database where datname = :n"), {"n": url.database}
        ).scalar()
        if not exists:
            quoted = conn.dialect.identifier_preparer.quote(url.database or "")
            conn.execute(text(f"create database {quoted}"))
    admin.dispose()


def expire_links(email: str) -> None:
    engine = create_engine(_url())
    with engine.begin() as conn:
        n = conn.execute(
            text(
                "update magic_link set expires_at = now() - interval '1 minute' "
                "where email = :e and used_at is null"
            ),
            {"e": email},
        ).rowcount
    engine.dispose()
    print(f"expired {n} link(s)")


if __name__ == "__main__":
    match sys.argv[1:]:
        case ["prepare"]:
            prepare()
        case ["expire-links", email]:
            expire_links(email)
        case _:
            sys.exit(__doc__)
