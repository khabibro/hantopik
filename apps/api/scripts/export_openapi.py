"""Write the API's OpenAPI spec as JSON, for packages/types (`make types`).

The spec depends on APP_ENV (the dev outbox route exists only in local/test, D-009), so the export
always uses APP_ENV=test: generated types then match what tests and e2e run against, and the output
does not depend on the caller's .env. No database connection is made.

Usage (from apps/api): PYTHONPATH=. uv run python scripts/export_openapi.py <output.json>
"""

import json
import os
import secrets
import sys
from pathlib import Path


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit("usage: export_openapi.py <output.json>")
    # Before importing the app (it builds settings at import): env vars win over .env, so the
    # caller's .env cannot change or break the export. None of these reach the spec.
    os.environ["APP_ENV"] = "test"
    os.environ["JWT_SECRET"] = secrets.token_urlsafe(48)
    os.environ["DATABASE_URL"] = "postgresql+psycopg://openapi:export@127.0.0.1:1/openapi_export"

    from app.core.config import Settings
    from app.main import create_app

    spec = create_app(Settings(app_env="test")).openapi()
    out = Path(sys.argv[1])
    out.write_text(json.dumps(spec, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {out} ({len(spec['paths'])} paths)")


if __name__ == "__main__":
    main()
