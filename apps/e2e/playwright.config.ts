import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright configuration for Kitsas Web E2E tests.
 *
 * Environment variables:
 *   BASE_URL  — web server URL (default: http://localhost:5173)
 *   API_URL   — API server URL (default: http://localhost:3001)
 *   CI        — set to "true" in CI environments
 */
const BASE_URL = process.env["BASE_URL"] ?? "http://localhost:5173";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false, // run sequentially to avoid DB conflicts in shared test book
  forbidOnly: !!process.env["CI"],
  retries: process.env["CI"] ? 2 : 0,
  workers: process.env["CI"] ? 1 : 1,
  timeout: 30_000,
  expect: { timeout: 8_000 },

  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report", open: "never" }],
    ["junit", { outputFile: "playwright-report/junit.xml" }],
    ["json", { outputFile: "playwright-report/results.json" }],
  ],

  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "on-first-retry",
    actionTimeout: 10_000,
    navigationTimeout: 15_000,
  },

  projects: [
    // Global setup — logs in and saves auth state cookie + localStorage
    {
      name: "setup",
      testDir: ".",          // search root e2e dir, not just ./tests
      testMatch: /global\.setup\.ts/,
    },

    // Chromium (primary — supports page.coverage for code coverage)
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        storageState: "fixtures/auth-state.json",
      },
      dependencies: ["setup"],
    },

    // Firefox (CI only)
    ...(process.env["CI"]
      ? [
          {
            name: "firefox",
            use: {
              ...devices["Desktop Firefox"],
              storageState: "fixtures/auth-state.json",
            },
            dependencies: ["setup"],
          },
        ]
      : []),
  ],

  // Start web dev server if not running in CI (Docker handles this in CI)
  webServer: process.env["CI"]
    ? undefined
    : {
        command: "pnpm --filter @kitsas/web dev",
        url: BASE_URL,
        reuseExistingServer: true,
        timeout: 60_000,
        cwd: "../..",
      },
});
