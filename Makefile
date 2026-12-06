SHELL := /bin/bash
.DEFAULT_GOAL := help

API_DIR := apps/api
WEB_DIR := apps/web

.PHONY: help install db-up db-down migrate migrate-down dev api web \
	lint lint-api lint-web typecheck typecheck-api typecheck-web test test-api test-web \
	e2e content-check ci clean

help: ## List targets
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  %-14s %s\n", $$1, $$2}'

.env: ## Create .env from .env.example with a fresh random JWT_SECRET
	cp .env.example .env
	python3 -c "import pathlib, re, secrets; p = pathlib.Path('.env'); \
		p.write_text(re.sub(r'(?m)^JWT_SECRET=$$', 'JWT_SECRET=' + secrets.token_urlsafe(48), p.read_text()))"

install: .env ## Install API (uv) and web (pnpm) dependencies
	cd $(API_DIR) && uv sync --python 3.12
	cd $(WEB_DIR) && pnpm install

db-up: ## Start Postgres 16 and wait until healthy
	docker compose up -d --wait db

db-down: ## Stop Postgres
	docker compose down

migrate: db-up ## Apply Alembic migrations (upgrade head)
	cd $(API_DIR) && uv run alembic upgrade head

migrate-down: db-up ## Roll back every migration (downgrade base)
	cd $(API_DIR) && uv run alembic downgrade base

dev: .env install db-up migrate ## Run Postgres, migrations, API (:8000) and web (:3000)
	./scripts/dev.sh

api: ## Run only the API
	cd $(API_DIR) && uv run uvicorn app.main:app --reload --port $${API_PORT:-8000}

web: ## Run only the web app
	cd $(WEB_DIR) && pnpm dev

# Granular targets: used by CI (.github/workflows/ci.yml), the git hooks and the aggregates below.
lint-api: ## Lint API (ruff check + format check)
	cd $(API_DIR) && uv run ruff check . && uv run ruff format --check .

lint-web: ## Lint web (eslint)
	cd $(WEB_DIR) && pnpm lint

typecheck-api: ## Type-check API (mypy strict)
	cd $(API_DIR) && uv run mypy app

typecheck-web: ## Type-check web (tsc)
	cd $(WEB_DIR) && pnpm typecheck

test-api: ## API tests (pytest: unit + Postgres integration; needs a reachable Postgres)
	cd $(API_DIR) && uv run pytest

test-web: ## Web unit tests (vitest)
	cd $(WEB_DIR) && pnpm test

lint: lint-api lint-web ## Lint API and web

typecheck: typecheck-api typecheck-web ## Type-check API and web

test: db-up ## API (unit + integration) and web (vitest) tests; Playwright is `make e2e` (D-006)
	$(MAKE) test-api
	$(MAKE) test-web

e2e: ## Web e2e + axe (Playwright; starts API + web; needs Postgres: make db-up)
	cd $(WEB_DIR) && pnpm exec playwright install chromium && pnpm e2e

content-check: ## Validate content/ (full checks arrive in P2.1)
	python3 scripts/content_check.py content

ci: ## Local CI: db-up, lint, typecheck, test, content-check, e2e (stops at first failure)
	./scripts/ci.sh

clean: ## Remove build artefacts
	rm -rf $(API_DIR)/.venv $(API_DIR)/.pytest_cache $(WEB_DIR)/node_modules $(WEB_DIR)/.next
