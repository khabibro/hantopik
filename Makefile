SHELL := /bin/bash
.DEFAULT_GOAL := help

API_DIR := apps/api
WEB_DIR := apps/web

.PHONY: help install db-up db-down migrate migrate-down dev api web lint typecheck test e2e content-check clean

help: ## List targets
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  %-14s %s\n", $$1, $$2}'

.env:
	cp .env.example .env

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

lint: ## Lint API (ruff) and web (eslint)
	cd $(API_DIR) && uv run ruff check . && uv run ruff format --check .
	cd $(WEB_DIR) && pnpm lint

typecheck: ## Type-check API (mypy) and web (tsc)
	cd $(API_DIR) && uv run mypy app
	cd $(WEB_DIR) && pnpm typecheck

test: db-up ## Run API (pytest, incl. DB integration tests) and web (vitest) tests
	cd $(API_DIR) && uv run pytest
	cd $(WEB_DIR) && pnpm test

e2e: ## Web e2e + axe (Playwright; installs Chromium if needed)
	cd $(WEB_DIR) && pnpm exec playwright install chromium && pnpm e2e

content-check: ## Validate content/ (full checks arrive in P2.1)
	python3 scripts/content_check.py content

clean: ## Remove build artefacts
	rm -rf $(API_DIR)/.venv $(API_DIR)/.pytest_cache $(WEB_DIR)/node_modules $(WEB_DIR)/.next
