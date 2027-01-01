import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end smoke tests (`npm run test:e2e`, NLA-68). With `E2E_BASE_URL` they run against that
 * deployment; without it they start (or reuse) the dev server on port 3000, the only local origin
 * the API's CORS list allows. See docs/qa/README.md.
 */
const baseURL = process.env.E2E_BASE_URL || "http://localhost:3000";

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  // One at a time: the steps create guest sessions on a shared backend.
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 30_000 },
  retries: 1,
  reporter: [["list"], ["json", { outputFile: "qa-results/e2e-results.json" }]],
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    // E2E_BROWSER_CHANNEL=chrome uses an installed Chrome instead of Playwright's Chromium.
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: process.env.E2E_BROWSER_CHANNEL } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: "npm run dev", url: baseURL, reuseExistingServer: true, timeout: 180_000 },
});
