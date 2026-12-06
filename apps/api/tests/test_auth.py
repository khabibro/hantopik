"""Magic-link sign-in, JWT verification, refresh rotation, CSRF, dev outbox (integration)."""

import uuid
from datetime import timedelta

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.engine import Engine

from app.auth.tokens import encode_access_token, hash_token
from app.core.config import Settings, get_settings
from app.main import create_app
from tests.conftest import CSRF, bearer, cookie, make_client, request_link, sign_in

pytestmark = [pytest.mark.integration, pytest.mark.usefixtures("clean_db")]

ME = "/api/v1/me"


def _scalar(engine: Engine, sql: str, **params: object) -> object:
    with engine.connect() as conn:
        return conn.execute(text(sql), params).scalar()


# --- magic link -------------------------------------------------------------------------------


def test_happy_path_creates_user_on_verify_not_request(clean_db: Engine) -> None:
    client = make_client()
    token = request_link(client, "Ana@Example.com")
    assert _scalar(clean_db, "select count(*) from app_user") == 0, "no account before verify"
    # Only the hash is stored.
    assert (
        _scalar(
            clean_db, "select count(*) from magic_link where token_hash = :h", h=hash_token(token)
        )
        == 1
    )
    assert _scalar(clean_db, "select count(*) from magic_link where token_hash = :t", t=token) == 0

    res = client.post("/api/v1/auth/verify", json={"token": token})
    assert res.status_code == 200
    body = res.json()
    assert body["user"]["email"] == "ana@example.com"
    assert body["user"]["role"] == "learner"
    assert body["has_profile"] is False
    assert body["has_required_consents"] is False

    uid = body["user"]["id"]
    assert _scalar(clean_db, "select auth_sub from app_user where id = :i", i=uid) == f"email:{uid}"

    cookies = res.headers.get_list("set-cookie")
    for name in ("ht_access", "ht_refresh"):
        c = next(c for c in cookies if c.startswith(f"{name}="))
        lowered = c.lower()
        assert "httponly" in lowered and "samesite=lax" in lowered and "path=/" in lowered
        assert "secure" in lowered  # APP_ENV=test != local
    assert client.get(ME).status_code == 200

    # A second sign-in reuses the account.
    again = sign_in("ana@example.com")
    assert again.get(ME).json()["user"]["id"] == uid
    assert _scalar(clean_db, "select count(*) from app_user") == 1


def test_events_recorded_without_email(clean_db: Engine) -> None:
    sign_in("ev@example.com")
    with clean_db.connect() as conn:
        rows = conn.execute(text("select name, user_id, props::text from event order by id")).all()
    assert [r.name for r in rows] == ["signin_requested", "signin_verified"]
    assert rows[0].user_id is None
    assert rows[1].user_id is not None
    assert all("@" not in r.props for r in rows)


def test_expired_link_returns_410(clean_db: Engine) -> None:
    client = make_client()
    token = request_link(client, "late@example.com")
    with clean_db.begin() as conn:
        conn.execute(text("update magic_link set expires_at = now() - interval '1 second'"))
    res = client.post("/api/v1/auth/verify", json={"token": token})
    assert res.status_code == 410
    assert res.json()["error"]["code"] == "link_expired"
    assert res.json()["error"]["details"] == {"email": "late@example.com"}
    assert "set-cookie" not in res.headers


def test_link_ttl_is_15_minutes(clean_db: Engine) -> None:
    request_link(make_client(), "ttl@example.com")
    ttl = _scalar(clean_db, "select extract(epoch from expires_at - created_at) from magic_link")
    assert abs(float(ttl) - 15 * 60) < 5  # type: ignore[arg-type]


def test_reused_link_returns_409() -> None:
    client = make_client()
    token = request_link(client, "twice@example.com")
    assert client.post("/api/v1/auth/verify", json={"token": token}).status_code == 200
    res = make_client().post("/api/v1/auth/verify", json={"token": token})
    assert res.status_code == 409
    assert res.json()["error"]["code"] == "link_used"


def test_invalid_link_returns_400() -> None:
    res = make_client().post("/api/v1/auth/verify", json={"token": "not-a-real-token"})
    assert res.status_code == 400
    assert res.json()["error"]["code"] == "link_invalid"


def test_rate_limit_on_sixth_request() -> None:
    client = make_client()
    payload = {"email": "busy@example.com", "age_18_plus": True}
    for _ in range(5):
        assert client.post("/api/v1/auth/magic-link", json=payload).status_code == 202
    res = client.post("/api/v1/auth/magic-link", json=payload)
    assert res.status_code == 429
    assert res.json()["error"]["code"] == "rate_limited"
    # Case-insensitive: the same address in capitals is the same bucket.
    res = client.post("/api/v1/auth/magic-link", json={**payload, "email": "BUSY@example.com"})
    assert res.status_code == 429
    # Other addresses are unaffected.
    other = {"email": "calm@example.com", "age_18_plus": True}
    assert client.post("/api/v1/auth/magic-link", json=other).status_code == 202


def test_age_required(clean_db: Engine) -> None:
    res = make_client().post(
        "/api/v1/auth/magic-link", json={"email": "kid@example.com", "age_18_plus": False}
    )
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "age_required"
    assert _scalar(clean_db, "select count(*) from magic_link") == 0


def test_invalid_email_is_422() -> None:
    res = make_client().post("/api/v1/auth/magic-link", json={"email": "nope", "age_18_plus": True})
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "validation_error"


def test_no_enumeration() -> None:
    sign_in("known@example.com")
    client = make_client()
    known = client.post(
        "/api/v1/auth/magic-link", json={"email": "known@example.com", "age_18_plus": True}
    )
    unknown = client.post(
        "/api/v1/auth/magic-link", json={"email": "nobody@example.com", "age_18_plus": True}
    )
    assert known.status_code == unknown.status_code == 202
    assert known.json() == unknown.json() == {"status": "sent"}


# --- JWT --------------------------------------------------------------------------------------


def test_jwt_missing_bad_signature_expired_are_401() -> None:
    client = sign_in("jwt@example.com")
    uid = uuid.UUID(client.get(ME).json()["user"]["id"])
    key = get_settings().jwt_key
    anon = make_client()

    cases = {
        "missing": {},
        "bad signature": {"Authorization": f"Bearer {encode_access_token(uid, 'x' * 40)}"},
        "expired": {
            "Authorization": "Bearer " + encode_access_token(uid, key, ttl=timedelta(seconds=-1))
        },
        "garbage": {"Authorization": "Bearer abc.def.ghi"},
        "not bearer": {"Authorization": "Basic dXNlcjpwYXNz"},
        "none alg": {
            "Authorization": "Bearer "
            + jwt.encode({"sub": str(uid), "typ": "access"}, None, algorithm="none")
        },
    }
    for name, headers in cases.items():
        res = anon.get(ME, headers=headers)
        assert res.status_code == 401, name
        assert res.json()["error"]["code"] == "unauthenticated", name

    # A valid Bearer token works without any cookie.
    good = {"Authorization": f"Bearer {encode_access_token(uid, key)}"}
    assert anon.get(ME, headers=good).status_code == 200


def test_bad_cookie_is_401() -> None:
    res = make_client().get(ME, headers=cookie("ht_access", "garbage"))
    assert res.status_code == 401
    assert res.json()["error"]["code"] == "unauthenticated"


# --- refresh ----------------------------------------------------------------------------------


def test_refresh_rotates_tokens(clean_db: Engine) -> None:
    client = sign_in("rot@example.com")
    old_refresh = client.cookies.get("ht_refresh")
    res = client.post("/api/v1/auth/refresh", headers=CSRF)
    assert res.status_code == 200
    assert client.cookies.get("ht_refresh") != old_refresh
    assert client.get(ME).status_code == 200
    with clean_db.connect() as conn:
        rows = conn.execute(
            text("select family_id, revoked_at from refresh_token order by created_at")
        ).all()
    assert len(rows) == 2
    assert rows[0].family_id == rows[1].family_id
    assert rows[0].revoked_at is not None and rows[1].revoked_at is None


def test_refresh_reuse_revokes_the_family(clean_db: Engine) -> None:
    client = sign_in("reuse@example.com")
    stolen = client.cookies.get("ht_refresh")
    assert client.post("/api/v1/auth/refresh", headers=CSRF).status_code == 200
    current = client.cookies.get("ht_refresh")

    res = make_client().post("/api/v1/auth/refresh", headers=CSRF | cookie("ht_refresh", stolen))
    assert res.status_code == 401
    assert res.json()["error"]["code"] == "refresh_reused"
    assert _scalar(clean_db, "select count(*) from refresh_token where revoked_at is null") == 0

    # The legitimate holder's newest token is dead too.
    res = make_client().post("/api/v1/auth/refresh", headers=CSRF | cookie("ht_refresh", current))
    assert res.status_code == 401
    assert res.json()["error"]["code"] == "refresh_reused"


def test_refresh_requires_csrf_header_and_cookie() -> None:
    client = sign_in("rcsrf@example.com")
    res = client.post("/api/v1/auth/refresh")
    assert res.status_code == 403
    assert res.json()["error"]["code"] == "csrf"
    assert make_client().post("/api/v1/auth/refresh", headers=CSRF).status_code == 401


def test_logout_revokes_family_and_clears_cookies(clean_db: Engine) -> None:
    client = sign_in("bye@example.com")
    refresh = client.cookies.get("ht_refresh")
    res = client.post("/api/v1/auth/logout", headers=CSRF)
    assert res.status_code == 200
    assert client.cookies.get("ht_access") is None
    assert client.cookies.get("ht_refresh") is None
    assert client.get(ME).status_code == 401
    assert _scalar(clean_db, "select count(*) from refresh_token where revoked_at is null") == 0
    res = make_client().post("/api/v1/auth/refresh", headers=CSRF | cookie("ht_refresh", refresh))
    assert res.status_code == 401
    assert res.json()["error"]["code"] == "refresh_reused"


# --- CSRF -------------------------------------------------------------------------------------


def test_cookie_put_without_header_is_403_csrf() -> None:
    client = sign_in("csrf@example.com")
    res = client.put(f"{ME}/profile", json={"target_writing": 50})
    assert res.status_code == 403
    assert res.json()["error"]["code"] == "csrf"
    res = client.put(f"{ME}/profile", json={"target_writing": 50}, headers=CSRF)
    assert res.status_code == 200
    # Reads need no header; Bearer requests need no header.
    assert client.get(ME).status_code == 200
    anon = make_client()
    res = anon.put(f"{ME}/profile", json={"target_writing": 60}, headers=bearer(client))
    assert res.status_code == 200


# --- dev outbox -------------------------------------------------------------------------------


def test_dev_outbox_404_for_unknown_address() -> None:
    res = make_client().get("/api/v1/dev/outbox", params={"email": "ghost@example.com"})
    assert res.status_code == 404
    assert res.json()["error"]["code"] == "not_found"


@pytest.mark.parametrize("env", ["staging", "production"])
def test_dev_outbox_not_mounted_outside_local_and_test(env: str) -> None:
    settings = Settings(app_env=env, jwt_secret="p" * 40)  # type: ignore[arg-type]
    client = TestClient(create_app(settings), base_url="https://testserver")
    res = client.get("/api/v1/dev/outbox", params={"email": "a@example.com"})
    assert res.status_code == 404
    assert res.json()["error"]["code"] == "http_404"
    # And no sign-in link is logged or stored: email is refused until a provider exists (P1.5).
    res = client.post(
        "/api/v1/auth/magic-link", json={"email": "prod@example.com", "age_18_plus": True}
    )
    assert res.status_code == 503
    assert res.json()["error"]["code"] == "email_unavailable"
