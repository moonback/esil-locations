import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
export const E2E_DATABASE_URL = process.env.E2E_DATABASE_URL ?? "postgresql://esil:esil@localhost:5432/esil_e2e?schema=public";

/**
 * Tests de bout en bout sur le build de production (`npm run build` au préalable),
 * avec une base PostgreSQL dédiée, réinitialisée par tests/e2e/global-setup.ts.
 */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
    // Chromium déjà présent sur la machine (sinon : npx playwright install chromium)
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {},
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /public\.spec\.ts/ },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/robots.txt`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: {
      DATABASE_URL: E2E_DATABASE_URL,
      AUTH_SECRET: "e2e-secret-0123456789abcdef0123456789",
      AUTH_TRUST_HOST: "true",
      NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`,
      EMAIL_PROVIDER: "console",
      UPLOAD_DIR: "./storage/e2e-uploads",
    },
  },
});
