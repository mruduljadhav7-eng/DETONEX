import { defineConfig, devices } from "@playwright/test";

const PORT = process.env.PORT ?? "20950";

// Resolve the base URL Playwright should drive the lab through:
//   1. PLAYWRIGHT_BASE_URL — explicit override (CI / custom deploys).
//   2. https://$REPLIT_DEV_DOMAIN — the Replit workspace proxy. Required on
//      Replit because the chem-lab dev server does not itself serve `/api`;
//      that path is only routed to the api-server through the proxy.
//   3. http://localhost:$PORT — local fallback for non-Replit environments
//      where another reverse proxy or vite proxy handles `/api`.
const BASE_URL =
  process.env.PLAYWRIGHT_BASE_URL ??
  (process.env.REPLIT_DEV_DOMAIN
    ? `https://${process.env.REPLIT_DEV_DOMAIN}`
    : `http://localhost:${PORT}`);

export default defineConfig({
  testDir: "./tests",
  testMatch: /.*\.spec\.ts$/,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: process.env.CI ? "line" : [["list"]],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    headless: true,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
