import time
from collections.abc import Iterator

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.main import app

client = TestClient(app)


def test_unknown_route_uses_error_shape() -> None:
    res = client.get("/api/v1/does-not-exist")
    assert res.status_code == 404
    assert res.json()["error"]["code"] == "http_404"


def test_health_db_down_returns_503_error_shape() -> None:
    # Nothing listens on port 1, so the connection is refused.
    dead = create_engine(
        "postgresql+psycopg://x:x@127.0.0.1:1/x", connect_args={"connect_timeout": 2}
    )

    def broken_db() -> Iterator[Session]:
        with Session(dead) as s:
            yield s

    app.dependency_overrides[get_db] = broken_db
    try:
        started = time.monotonic()
        res = client.get("/api/v1/health")
        elapsed = time.monotonic() - started
    finally:
        app.dependency_overrides.clear()
        dead.dispose()

    assert res.status_code == 503
    assert res.json() == {"error": {"code": "db_unavailable", "message": "Database is unavailable"}}
    assert elapsed < 5
