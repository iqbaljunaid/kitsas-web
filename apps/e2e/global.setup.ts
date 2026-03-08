/**
 * global.setup.ts — Playwright project-based setup
 *
 * Runs once before all tests (via the "setup" project dependency):
 *  1. Obtain the refresh token from the API directly (bypassing browser Secure
 *     cookie restriction) and inject it without the Secure flag so it works
 *     over HTTP in the test environment.
 *  2. Log in via the UI form so Zustand/React state is initialised.
 *  3. Select the test book (sets bookToken in memory + bookId in localStorage).
 *  4. Save storageState to fixtures/auth-state.json for reuse by all tests.
 *
 * NOTE: This file must use test() calls (not export default) because it is
 * configured as a Playwright project (not globalSetup). The "setup" project
 * produces auth-state.json which the "chromium" project depends on.
 */
import { test as setup, request } from "@playwright/test";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const BASE_URL = process.env["BASE_URL"] ?? "http://localhost:5173";
const TEST_EMAIL = process.env["TEST_EMAIL"] ?? "test@example.com";
const TEST_PASSWORD = process.env["TEST_PASSWORD"] ?? "password123";
const TEST_BOOK_ID =
  process.env["TEST_BOOK_ID"] ?? "11111111-1111-1111-1111-111111111111";

const AUTH_STATE_PATH = path.join(__dirname, "fixtures", "auth-state.json");

setup("authenticate and save storage state", async ({ page }) => {
  // ── 0. Obtain refresh token via API and inject without Secure flag ──────────
  // The production Docker API sets Secure on the cookie, which browsers refuse
  // over HTTP. We call the login API directly, extract the JWT from Set-Cookie,
  // then manually add it to the browser context with secure:false.
  try {
    const apiCtx = await request.newContext({ baseURL: BASE_URL });
    const loginResp = await apiCtx.post("/api/v1/auth/token", {
      data: { email: TEST_EMAIL, salasana: TEST_PASSWORD },
    });
    const setCookieHeader = loginResp.headers()["set-cookie"] ?? "";
    const refreshTokenMatch = setCookieHeader.match(/refreshToken=([^;]+)/);
    if (refreshTokenMatch?.[1]) {
      await page.context().addCookies([
        {
          name: "refreshToken",
          value: refreshTokenMatch[1],
          domain: "localhost",
          path: "/api/v1/auth/refresh",
          httpOnly: true,
          secure: false, // allow over HTTP in test environment
          sameSite: "Strict",
        },
      ]);
      console.log("[setup] Injected non-Secure refresh cookie for HTTP testing");
    }
    await apiCtx.dispose();
  } catch (err) {
    console.warn("[setup] Could not inject refresh cookie:", err);
  }

  // ── 1. Navigate to login page ───────────────────────────────────────────────
  await page.goto(`${BASE_URL}/kirjaudu`);
  // App.tsx session restore may delay rendering routes; wait for the form to appear
  await page.getByLabel("Email address").waitFor({ state: "visible", timeout: 30_000 });

  // ── 2. Fill and submit the login form ──────────────────────────────────────
  await page.getByLabel("Email address").fill(TEST_EMAIL);
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();

  // Wait for redirect to book selection page (/)
  await page.waitForURL("/", { timeout: 15_000 });

  // ── 3. Select the test book ─────────────────────────────────────────────────
  // AloitusSivu renders books as <button> elements inside main.
  // Try named book first, fall back to first book button in the list.
  const bookLink = page.getByRole("button").filter({ hasText: /Test|Kitsas/i }).first();
  const hasNamedBook = await bookLink.isVisible({ timeout: 5_000 }).catch(() => false);
  if (hasNamedBook) {
    await bookLink.click();
  } else {
    await page.locator("main button").first().click();
  }

  // Wait for navigation to a book-scoped route
  await page.waitForURL(/\/(kirjaus|selaus|raportti|laskutus)/, { timeout: 15_000 });

  // ── 4. Save storage state ───────────────────────────────────────────────────
  const fixturesDir = path.join(__dirname, "fixtures");
  if (!fs.existsSync(fixturesDir)) {
    fs.mkdirSync(fixturesDir, { recursive: true });
  }

  await page.context().storageState({ path: AUTH_STATE_PATH });

  // Patch the saved state: mark refreshToken as non-Secure so tests can send it
  // over HTTP (localhost). The production API sets Secure=true which Chromium
  // may or may not honour when restoring storageState over HTTP.
  const savedState = JSON.parse(fs.readFileSync(AUTH_STATE_PATH, "utf-8")) as {
    cookies: Array<{ name: string; secure: boolean }>;
    origins: unknown[];
  };
  for (const cookie of savedState.cookies) {
    if (cookie.name === "refreshToken") {
      cookie.secure = false;
    }
  }
  fs.writeFileSync(AUTH_STATE_PATH, JSON.stringify(savedState, null, 2));

  console.log(`[setup] Auth state saved to ${AUTH_STATE_PATH}. Book: ${TEST_BOOK_ID}`);
});
