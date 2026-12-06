import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const API_PORT = Number(process.env.E2E_API_PORT ?? 8100);

/**
 * The API runs too (APP_ENV=test: dev outbox mounted, Secure cookies) against its own database,
 * hantopik_e2e_test, created and migrated on start. Shared with e2e/support.ts.
 */
export const E2E_API_ENV = {
  APP_ENV: "test",
  DATABASE_URL:
    process.env.E2E_DATABASE_URL ??
    "postgresql+psycopg://hantopik:hantopik@localhost:5432/hantopik_e2e_test",
  WEB_BASE_URL: `http://localhost:${PORT}`,
  // Not a secret: e2e only. CI may override it with its own test value.
  JWT_SECRET: process.env.JWT_SECRET ?? "e2e-only-not-a-secret-0123456789abcdef",
};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // CI also writes an HTML report (uploaded as an artifact when e2e fails).
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command:
        "uv run python scripts/e2e_db.py prepare && uv run alembic upgrade head && " +
        `uv run uvicorn app.main:app --port ${API_PORT}`,
      cwd: "../api",
      env: E2E_API_ENV,
      url: `http://localhost:${API_PORT}/api/v1/health`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      // Production build + `next start` (no dev overlay to skew axe or tab order).
      command: `pnpm build && pnpm start --port ${PORT}`,
      env: { API_INTERNAL_URL: `http://localhost:${API_PORT}`, APP_ENV: "test" },
      url: `http://localhost:${PORT}/signin`,
      reuseExistingServer: false,
      timeout: 240_000,
    },
  ],
});
