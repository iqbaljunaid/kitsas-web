/**
 * coverage.ts — Istanbul coverage collection for Playwright E2E tests.
 *
 * The web app must be built with vite-plugin-istanbul (VITE_COVERAGE=true)
 * for window.__coverage__ to be populated during tests.
 *
 * After each test, this fixture:
 *  1. Calls page.evaluate(() => window.__coverage__) to extract the coverage data
 *  2. Writes a JSON shard to .nyc_output/{uuid}.json
 *
 * After all tests, run: nyc report --reporter=html --reporter=lcov
 * to merge shards and generate the final coverage report.
 */
import type { Page } from "@playwright/test";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const NYC_OUTPUT = path.join(__dirname, "..", ".nyc_output");

export async function saveCoverage(page: Page): Promise<void> {
  try {
    const coverage = await page.evaluate(
      () => (window as unknown as { __coverage__?: unknown }).__coverage__
    );

    if (!coverage) return;

    if (!fs.existsSync(NYC_OUTPUT)) {
      fs.mkdirSync(NYC_OUTPUT, { recursive: true });
    }

    const filename = path.join(NYC_OUTPUT, `${randomUUID()}.json`);
    fs.writeFileSync(filename, JSON.stringify(coverage));
  } catch {
    // Coverage collection is best-effort — don't fail tests if it errors
  }
}
