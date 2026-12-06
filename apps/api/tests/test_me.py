"""GET /me, PUT /me/profile, POST /me/consents, require_consents (AC1), isolation (AC2)."""

from typing import Annotated

import pytest
from fastapi import APIRouter, Depends
from fastapi.dependencies.models import Dependant
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.engine import Engine

from app.auth.deps import REQUIRED_FOR_WRITING, require_consents
from app.db.models import AppUser
from app.main import app
from tests.conftest import CSRF, bearer, make_client, sign_in

pytestmark = [pytest.mark.integration, pytest.mark.usefixtures("clean_db")]

ME = "/api/v1/me"

# AC1: a test-only router guarded by require_consents(*REQUIRED_FOR_WRITING).
gated = APIRouter()


@gated.post("/api/v1/_test/gated")
def gated_route(
    user: Annotated[AppUser, Depends(require_consents(*REQUIRED_FOR_WRITING))],
) -> dict[str, str]:
    return {"user_id": str(user.id)}


@pytest.fixture(scope="module", autouse=True)
def _mount_gated() -> None:
    if not any(getattr(r, "path", "") == "/api/v1/_test/gated" for r in app.router.routes):
        app.include_router(gated)


def consent(client: TestClient, kind: str, granted: bool = True, version: str = "draft-1") -> dict:
    res = client.post(
        f"{ME}/consents", json={"kind": kind, "version": version, "granted": granted}, headers=CSRF
    )
    assert res.status_code == 201, res.text
    return dict(res.json())


# --- AC1 --------------------------------------------------------------------------------------


def test_ac1_consent_gate() -> None:
    assert REQUIRED_FOR_WRITING == ("terms", "ai_processing_overseas")
    client = sign_in("gate@example.com")

    def gated_status() -> tuple[int, dict]:
        res = client.post("/api/v1/_test/gated", headers=CSRF)
        return res.status_code, res.json()

    status, body = gated_status()
    assert status == 403
    assert body["error"]["code"] == "consent_required"
    assert body["error"]["details"] == {"missing": ["terms", "ai_processing_overseas"]}

    consent(client, "terms")
    status, body = gated_status()
    assert (status, body["error"]["details"]) == (403, {"missing": ["ai_processing_overseas"]})

    # granted=false does not count.
    consent(client, "ai_processing_overseas", granted=False)
    status, body = gated_status()
    assert (status, body["error"]["details"]) == (403, {"missing": ["ai_processing_overseas"]})

    consent(client, "ai_processing_overseas")
    status, body = gated_status()
    assert status == 200

    # Withdrawing (a newer granted=false row) closes the gate again.
    consent(client, "ai_processing_overseas", granted=False)
    status, body = gated_status()
    assert (status, body["error"]["details"]) == (403, {"missing": ["ai_processing_overseas"]})


def test_gate_needs_a_session() -> None:
    res = make_client().post("/api/v1/_test/gated", headers=CSRF)
    assert res.status_code == 401


# --- GET /me ----------------------------------------------------------------------------------


def test_me_requires_auth() -> None:
    res = make_client().get(ME)
    assert res.status_code == 401
    assert res.json() == {"error": {"code": "unauthenticated", "message": "Sign in to continue"}}


def test_me_shape() -> None:
    client = sign_in("shape@example.com")
    body = client.get(ME).json()
    assert set(body) == {"user", "profile", "consents", "flags"}
    assert set(body["user"]) == {"id", "email", "role"}
    assert body["user"]["email"] == "shape@example.com"
    assert body["profile"] is None
    assert body["consents"] == {}
    assert body["flags"] == {"scores_numeric": False}


# --- PUT /me/profile --------------------------------------------------------------------------


def test_profile_upsert_and_partial_update(clean_db: Engine) -> None:
    client = sign_in("prof@example.com")
    res = client.put(
        f"{ME}/profile",
        json={"exam_date": "2027-04-12", "target_writing": 60, "minutes_per_day": 30},
        headers=CSRF,
    )
    assert res.status_code == 200, res.text
    first = res.json()
    assert first["exam_format"] == "TOPIK_II_PBT"
    assert first["ui_language"] == "en"
    assert first["exam_date"] == "2027-04-12"

    res = client.put(f"{ME}/profile", json={"ui_language": "ko"}, headers=CSRF)
    second = res.json()
    assert second["ui_language"] == "ko"
    assert second["target_writing"] == 60, "omitted fields keep their value"
    assert second["created_at"] == first["created_at"]
    assert second["updated_at"] > first["updated_at"]
    assert client.get(ME).json()["profile"]["ui_language"] == "ko"
    assert _count(clean_db, "learner_profile") == 1


@pytest.mark.parametrize(
    "payload",
    [
        {"target_writing": -1},
        {"target_writing": 101},
        {"minutes_per_day": 9},
        {"minutes_per_day": 241},
        {"ui_language": "fr"},
        {"ui_language": None},
        {"exam_date": "not-a-date"},
        {"exam_format": "TOPIK_I"},
        {"user_id": "00000000-0000-0000-0000-000000000000"},
    ],
)
def test_profile_validation_422(payload: dict) -> None:
    client = sign_in("val@example.com")
    res = client.put(f"{ME}/profile", json=payload, headers=CSRF)
    assert res.status_code == 422, payload
    assert res.json()["error"]["code"] == "validation_error"


def test_profile_bounds_accepted() -> None:
    client = sign_in("bounds@example.com")
    for body in (
        {"target_writing": 0, "minutes_per_day": 10},
        {"target_writing": 100, "minutes_per_day": 240},
    ):
        assert client.put(f"{ME}/profile", json=body, headers=CSRF).status_code == 200


# --- POST /me/consents ------------------------------------------------------------------------


def test_consents_append_only(clean_db: Engine) -> None:
    client = sign_in("cons@example.com")
    first = consent(client, "research_use", granted=True)
    second = consent(client, "research_use", granted=False, version="draft-2")
    assert first["id"] != second["id"]
    assert _count(clean_db, "consent") == 2
    with clean_db.connect() as conn:
        rows = conn.execute(text("select granted from consent order by created_at")).scalars().all()
    assert rows == [True, False], "the first row is untouched"

    latest = client.get(ME).json()["consents"]
    assert latest == {
        "research_use": {
            "version": "draft-2",
            "granted": False,
            "created_at": second["created_at"],
        }
    }


def test_consent_rejects_unknown_kind() -> None:
    client = sign_in("kind@example.com")
    res = client.post(
        f"{ME}/consents",
        json={"kind": "everything", "version": "x", "granted": True},
        headers=CSRF,
    )
    assert res.status_code == 422


def test_no_route_deletes_or_updates_consents() -> None:
    for route in app.routes:
        if "consent" in getattr(route, "path", ""):
            assert getattr(route, "methods", set()) <= {"POST"}, route


# --- AC2 --------------------------------------------------------------------------------------


def test_ac2_users_are_isolated(clean_db: Engine) -> None:
    a = sign_in("a@example.com")
    b = sign_in("b@example.com")
    a_id = a.get(ME).json()["user"]["id"]
    b_id = b.get(ME).json()["user"]["id"]
    assert a_id != b_id

    b.put(f"{ME}/profile", json={"target_writing": 77, "minutes_per_day": 45}, headers=CSRF)
    consent(b, "terms")
    consent(b, "ai_processing_overseas")

    # A sees only A's (empty) data, by cookie and by Bearer.
    for headers in ({}, bearer(a)):
        me = (a if not headers else make_client()).get(ME, headers=headers).json()
        assert me["user"]["id"] == a_id
        assert me["user"]["email"] == "a@example.com"
        assert me["profile"] is None
        assert me["consents"] == {}

    # A's writes land on A only, whatever A puts in the body or query string.
    res = a.put(
        f"{ME}/profile",
        params={"user_id": b_id},
        json={"target_writing": 5},
        headers=CSRF,
    )
    assert res.status_code == 200
    res = a.put(f"{ME}/profile", json={"user_id": b_id, "target_writing": 6}, headers=CSRF)
    assert res.status_code == 422  # unknown fields are refused, not ignored
    res = a.post(
        f"{ME}/consents",
        params={"user_id": b_id},
        json={"kind": "terms", "version": "draft-1", "granted": False},
        headers=CSRF,
    )
    assert res.status_code == 201
    res = a.post(
        f"{ME}/consents",
        json={"kind": "terms", "version": "draft-1", "granted": False, "user_id": b_id},
        headers=CSRF,
    )
    assert res.status_code == 422

    b_me = b.get(ME).json()
    assert b_me["profile"]["target_writing"] == 77
    assert b_me["consents"]["terms"]["granted"] is True
    with clean_db.connect() as conn:
        b_rows = conn.execute(
            text("select count(*) from consent where user_id = :b"), {"b": b_id}
        ).scalar()
        a_target = conn.execute(
            text("select target_writing from learner_profile where user_id = :a"), {"a": a_id}
        ).scalar()
    assert b_rows == 2
    assert a_target == 5


def test_ac2_no_route_takes_a_user_id() -> None:
    """No route has path params, and no route reads a user id from path, query or header."""

    def names(dep: Dependant) -> set[str]:
        own = {p.name for p in dep.path_params + dep.query_params + dep.header_params}
        return own.union(*(names(d) for d in dep.dependencies))

    for route in app.routes:
        if isinstance(route, APIRoute) and route.path.startswith("/api/v1/"):
            assert not route.dependant.path_params, route.path
            assert not {n for n in names(route.dependant) if "user" in n or n == "id"}, route.path


def _count(engine: Engine, table: str) -> int:
    with engine.connect() as conn:
        return int(conn.execute(text(f"select count(*) from {table}")).scalar() or 0)  # noqa: S608
