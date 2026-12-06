"""Test setup.

The whole test process is pointed at a separate database (TEST_DATABASE_URL, default
hantopik_test on the docker-compose Postgres) BEFORE the app is imported, so the app's
engine and Alembic's env.py can never touch the dev database.
"""

import os
import re
from collections.abc import Iterator
from pathlib import Path

import pytest
from dotenv import dotenv_values
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine, make_url

API_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = API_DIR.parents[1]
DEFAULT_TEST_URL = "postgresql+psycopg://hantopik:hantopik@localhost:5432/hantopik_test"


def _test_database_url() -> str:
    url = os.environ.get("TEST_DATABASE_URL") or dotenv_values(REPO_ROOT / ".env").get(
        "TEST_DATABASE_URL"
    )
    return url or DEFAULT_TEST_URL


TEST_DATABASE_URL = _test_database_url()
_TEST_DB_NAME = make_url(TEST_DATABASE_URL).database or ""
if not re.fullmatch(r"[a-z0-9_]+_test", _TEST_DB_NAME):
    raise pytest.UsageError(
        f"TEST_DATABASE_URL must name a database ending in '_test' (got {_TEST_DB_NAME!r}); "
        "tests never run against the dev database."
    )
os.environ["DATABASE_URL"] = TEST_DATABASE_URL


@pytest.fixture(scope="session")
def test_db_url() -> str:
    """Create the test database on the same server if it is missing."""
    admin = create_engine(
        make_url(TEST_DATABASE_URL).set(database="postgres"),
        isolation_level="AUTOCOMMIT",
        connect_args={"connect_timeout": 2},
    )
    try:
        with admin.connect() as conn:
            exists = conn.execute(
                text("select 1 from pg_database where datname = :n"), {"n": _TEST_DB_NAME}
            ).scalar()
            if not exists:
                quoted = conn.dialect.identifier_preparer.quote(_TEST_DB_NAME)
                conn.execute(text(f"create database {quoted}"))
    finally:
        admin.dispose()
    return TEST_DATABASE_URL


@pytest.fixture(scope="session")
def db_engine(test_db_url: str) -> Iterator[Engine]:
    engine = create_engine(test_db_url, connect_args={"connect_timeout": 2})
    yield engine
    engine.dispose()
