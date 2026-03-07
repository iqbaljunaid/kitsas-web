/**
 * global.setup.ts — Playwright global setup
 *
 * Runs once before all tests:
 *  1. Log in via the UI form (sets httpOnly refresh cookie)
 *  2. Select the test book (sets bookToken in memory + bookId in localStorage)
 *  3. Save storageState to fixtures/auth-state.json for reuse
 *
 * The saved state includes:
 *  - httpOnly refresh cookie (used by App.tsx to auto-restore on load)
 *  - localStorage: { email, bookId } (kitsas-auth key)
 */
import { chromium, type FullConfig } from "@playwright/test";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const BASE_URL = process.env["BASE_URL"] ?? "http://localhost:5173";
const TEST_EMAIL = process.env["TEST_EMAIL"] ?? "test@example.com";
const TEST_PASSWORD = process.env["TEST_PASSWORD"] ?? "password123";
const TEST_BOOK_ID =
  process.env["TEST_BOOK_ID"] ?? "11111111-1111-1111-1111-111111111111";

export default async function globalSetup(_config: FullConfig): Promise<void> {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  // ── 1. Navigate to login page ───────────────────────────────────────────────
  await page.goto(`${BASE_URL}/kirjaudu`);
  await page.waitForLoadState("networkidle");

  // ── 2. Fill and submit the login form ──────────────────────────────────────
  await page.getByLabel("Email address").fill(TEST_EMAIL);
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();

  // Wait for redirect to book selection page (/)
  await page.waitForURL("/", { timeout: 15_000 });

  // ── 3. Select the test book ─────────────────────────────────────────────────
  // Click the first book in the list (or find by ID)
  const bookLink = page.getByRole("button").filter({ hasText: /Test|Kitsas/i }).first();
  const bookLinkFallback = page.getByRole("listitem").first();
  const hasNamedBook = await bookLink.isVisible().catch(() => false);
  if (hasNamedBook) {
    await bookLink.click();
  } else {
    await bookLinkFallback.click();
  }

  // Wait for navigation to a book-scoped route
  await page.waitForURL(/\/(kirjaus|selaus|raportti|laskutus)/, { timeout: 15_000 });

  // ── 4. Ensure we are on a book-scoped route ─────────────────────────────────
  // If the book selection didn't navigate automatically, navigate manually
  const currentUrl = page.url();
  if (!currentUrl.includes("kirjaus") && !currentUrl.includes("selaus")) {
    // Try direct access — App.tsx will restore the book via bookId in localStorage
    await page.goto(`${BASE_URL}/kirjaus`);
    await page.waitForLoadState("networkidle");
  }

  // ── 5. Save storage state ───────────────────────────────────────────────────
  const fixturesDir = path.join(__dirname, "fixtures");
  if (!fs.existsSync(fixturesDir)) {
    fs.mkdirSync(fixturesDir, { recursive: true });
  }

  await page.context().storageState({
    path: path.join(fixturesDir, "auth-state.json"),
  });

  console.log(`[setup] Auth state saved. Book: ${TEST_BOOK_ID}`);

  await browser.close();
}
