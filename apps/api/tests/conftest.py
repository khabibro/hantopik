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
from alembic import command
from alembic.config import Config
from dotenv import dotenv_values
from fastapi.testclient import TestClient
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
# APP_ENV=test: JWT_SECRET becomes optional (a random one is generated if unset), cookies are
# Secure (hence the https base_url below) and the dev outbox is mounted.
os.environ["APP_ENV"] = "test"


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


def alembic_config() -> Config:
    cfg = Config(str(API_DIR / "alembic.ini"))
    cfg.attributes["configure_logger"] = False
    return cfg


@pytest.fixture(scope="session")
def migrated_db(db_engine: Engine) -> Engine:
    command.upgrade(alembic_config(), "head")
    return db_engine


# Tables holding per-test data. flag (seeded by 0001) is kept.
_DATA_TABLES = "app_user, magic_link, dev_outbox, event"


@pytest.fixture
def clean_db(migrated_db: Engine) -> Engine:
    """Empty every data table (app_user cascades to profile, consent, refresh_token)."""
    with migrated_db.begin() as conn:
        conn.execute(text(f"truncate {_DATA_TABLES} restart identity cascade"))
    return migrated_db


def make_client() -> TestClient:
    """A fresh client with its own cookie jar. https, because cookies are Secure outside local."""
    from app.main import app

    return TestClient(app, base_url="https://testserver")


CSRF = {"X-Requested-With": "hantopik"}


def request_link(client: TestClient, email: str) -> str:
    """POST /auth/magic-link, then read the token back from the dev outbox."""
    res = client.post("/api/v1/auth/magic-link", json={"email": email, "age_18_plus": True})
    assert res.status_code == 202, res.text
    out = client.get("/api/v1/dev/outbox", params={"email": email})
    assert out.status_code == 200, out.text
    link = out.json()["link"]
    assert "/auth/callback?token=" in link
    return str(link.split("token=", 1)[1])


def sign_in(email: str) -> TestClient:
    """A client holding a fresh session (ht_access + ht_refresh cookies) for `email`."""
    client = make_client()
    res = client.post("/api/v1/auth/verify", json={"token": request_link(client, email)})
    assert res.status_code == 200, res.text
    return client


def bearer(client: TestClient) -> dict[str, str]:
    return {"Authorization": f"Bearer {client.cookies.get('ht_access')}"}


def cookie(name: str, value: str | None) -> dict[str, str]:
    """An explicit Cookie header (the client's jar keys cookies to 'testserver.local')."""
    assert value, f"no {name} value"
    return {"Cookie": f"{name}={value}"}
