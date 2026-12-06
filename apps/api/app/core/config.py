import secrets
from functools import lru_cache
from pathlib import Path
from typing import Literal, Self

from pydantic import SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# apps/api/app/core/config.py -> repo root is four levels up.
REPO_ROOT = Path(__file__).resolve().parents[4]

AppEnv = Literal["local", "test", "staging", "production"]

JWT_SECRET_MIN_BYTES = 32


class Settings(BaseSettings):
    """App settings. Environment variables win over the repo-root .env file."""

    model_config = SettingsConfigDict(
        env_file=REPO_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        # Never echo settings input (it can hold secrets) in validation errors at startup.
        hide_input_in_errors=True,
    )

    app_env: AppEnv = "local"
    database_url: str = "postgresql+psycopg://hantopik:hantopik@localhost:5432/hantopik"
    cors_origins: str = "http://localhost:3000"
    ai_provider: str = "fake"
    ai_api_key: SecretStr = SecretStr("")

    # Auth (D-007). Required everywhere except APP_ENV=test, where a random one is generated.
    jwt_secret: SecretStr | None = None
    # Public origin of the web app; magic links point at {web_base_url}/auth/callback.
    web_base_url: str = "http://localhost:3000"

    @model_validator(mode="after")
    def _require_jwt_secret(self) -> Self:
        value = self.jwt_secret.get_secret_value() if self.jwt_secret else ""
        if not value:
            if self.app_env != "test":
                raise ValueError(
                    "JWT_SECRET is required (at least 32 bytes). Generate one with: "
                    "python3 -c 'import secrets; print(secrets.token_urlsafe(48))'"
                )
            self.jwt_secret = SecretStr(secrets.token_urlsafe(48))
        elif len(value.encode()) < JWT_SECRET_MIN_BYTES:
            raise ValueError(f"JWT_SECRET must be at least {JWT_SECRET_MIN_BYTES} bytes")
        return self

    @property
    def jwt_key(self) -> str:
        assert self.jwt_secret is not None  # set by the validator
        return self.jwt_secret.get_secret_value()

    @property
    def cookie_secure(self) -> bool:
        return self.app_env != "local"

    @property
    def dev_tools_enabled(self) -> bool:
        """The dev outbox route exists only in local and test (D-009)."""
        return self.app_env in ("local", "test")

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
