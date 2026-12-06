"""D-007: JWT_SECRET is required (>= 32 bytes) everywhere except APP_ENV=test."""

import pytest
from pydantic import ValidationError

from app.core.config import Settings


@pytest.fixture(autouse=True)
def _no_secret_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("JWT_SECRET", raising=False)


@pytest.mark.parametrize("env", ["local", "staging", "production"])
def test_missing_secret_refuses_to_start(env: str) -> None:
    with pytest.raises(ValidationError, match="JWT_SECRET is required"):
        Settings(_env_file=None, app_env=env)  # type: ignore[call-arg, arg-type]


def test_short_secret_is_rejected() -> None:
    with pytest.raises(ValidationError, match="at least 32 bytes"):
        Settings(_env_file=None, app_env="local", jwt_secret="x" * 31)  # type: ignore[call-arg, arg-type]


def test_test_env_generates_a_secret() -> None:
    a = Settings(_env_file=None, app_env="test")  # type: ignore[call-arg]
    b = Settings(_env_file=None, app_env="test")  # type: ignore[call-arg]
    assert len(a.jwt_key) >= 32
    assert a.jwt_key != b.jwt_key


def test_cookie_secure_and_dev_tools_by_env() -> None:
    def s(env: str) -> Settings:
        return Settings(_env_file=None, app_env=env, jwt_secret="k" * 32)  # type: ignore[call-arg, arg-type]

    assert not s("local").cookie_secure
    assert all(s(e).cookie_secure for e in ("test", "staging", "production"))
    assert s("local").dev_tools_enabled and s("test").dev_tools_enabled
    assert not s("staging").dev_tools_enabled and not s("production").dev_tools_enabled
