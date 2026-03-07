/**
 * Custom Playwright test fixtures for Kitsas E2E tests.
 *
 * Provides:
 *  - `api`       — pre-authenticated API helper (book-scoped JWT)
 *  - `coverageReporter` — collects window.__coverage__ after each test
 */
import { test as base, type Page } from "@playwright/test";
import { ApiHelper } from "../helpers/api.js";
import { saveCoverage } from "../helpers/coverage.js";

export type KitsasFixtures = {
  /** API helper with book-scoped JWT — use for programmatic test data setup */
  api: ApiHelper;
  /** Automatically collected after each test when VITE_COVERAGE=true */
  coverageReporter: void;
};

export const test = base.extend<KitsasFixtures>({
  // ── API helper fixture ──────────────────────────────────────────────────────
  api: async ({ page: _page }, use) => {
    const helper = new ApiHelper();
    await helper.init();
    await use(helper);
    // Cleanup any data created in this test
    await helper.cleanup();
  },

  // ── Coverage collection fixture ─────────────────────────────────────────────
  // Automatically active when VITE_COVERAGE env var is set.
  // Collects window.__coverage__ from the browser and writes to .nyc_output/.
  coverageReporter: [
    async ({ page }, use) => {
      await use();
      if (process.env["VITE_COVERAGE"] === "true") {
        await saveCoverage(page);
      }
    },
    { auto: true },
  ],
});

export { expect } from "@playwright/test";

// ── Navigation helpers ──────────────────────────────────────────────────────
/** Click a sidebar nav link by its English display text */
export async function navigateTo(
  page: Page,
  label: string
): Promise<void> {
  await page.getByRole("navigation").getByText(label, { exact: true }).click();
  await page.waitForLoadState("networkidle");
}
