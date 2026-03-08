/**
 * 01-auth.spec.ts — Authentication tests
 *
 * Tests:
 *  - Login page renders correctly
 *  - Successful login navigates to book selection
 *  - Wrong password shows error
 *  - Missing fields show validation errors
 *  - Logout clears session and redirects
 *  - Session restores from refresh cookie on page reload
 */
import { test, expect } from "@playwright/test";
import { LoginPage } from "../pages/LoginPage.js";
import { AppPage } from "../pages/AppPage.js";

const TEST_EMAIL = process.env["TEST_EMAIL"] ?? "test@example.com";
const TEST_PASSWORD = process.env["TEST_PASSWORD"] ?? "password123";

// These tests do NOT use storageState — they test raw auth flows
test.use({ storageState: { cookies: [], origins: [] } });

test.describe("Authentication", () => {
  test("login page renders Kitsas branding", async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();

    await expect(loginPage.heading).toBeVisible();
    await expect(page.getByText("Bookkeeping software")).toBeVisible();
    await expect(loginPage.emailInput).toBeVisible();
    await expect(loginPage.passwordInput).toBeVisible();
    await expect(loginPage.submitButton).toBeVisible();
  });

  test("successful login redirects to book selection", async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.loginAndWait(TEST_EMAIL, TEST_PASSWORD);

    // Should now be on the book selection page
    await expect(page).toHaveURL("/");
    // AloitusSivu shows "Select ledger" heading and book buttons in main
    await expect(page.getByRole("heading", { name: "Select ledger" })).toBeVisible();
    await expect(page.locator("main button").first()).toBeVisible();
  });

  test("wrong password shows error message", async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(TEST_EMAIL, "wrongpassword!");

    const error = await loginPage.getErrorText();
    expect(error).toBeTruthy();
    // Should stay on login page
    await expect(page).toHaveURL("/kirjaudu");
  });

  test("empty email shows validation error", async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.passwordInput.fill("somepassword");
    await loginPage.submitButton.click();

    // HTML5 validation or react-hook-form validation fires
    const emailError = page.locator("p.text-red-600").first();
    await expect(emailError).toBeVisible({ timeout: 3000 });
  });

  test("password too short shows validation error", async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.emailInput.fill(TEST_EMAIL);
    await loginPage.passwordInput.fill("short"); // < 8 chars
    await loginPage.submitButton.click();

    const passwordError = page.locator("p.text-red-600").first();
    await expect(passwordError).toBeVisible({ timeout: 3000 });
  });

  test("logout clears session and redirects to login", async ({ page }) => {
    // First log in
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.loginAndWait(TEST_EMAIL, TEST_PASSWORD);

    // Select the first book from main content (not header buttons like "Log out")
    const firstBookButton = page.locator("main button").first();
    await firstBookButton.click();
    await page.waitForURL(/\/(kirjaus|selaus)/, { timeout: 15_000 });

    // Log out using sidebar
    const appPage = new AppPage(page);
    await appPage.logout();

    await expect(page).toHaveURL("/kirjaudu");
    // Auth header disappears
    await expect(loginPage.heading).toBeVisible();
  });

  test("session restores from httpOnly cookie on page reload", async ({
    page,
  }) => {
    // The production Docker API sets Secure on the refresh cookie, which
    // browsers refuse over HTTP. We obtain the refresh token value via a
    // direct API call (bypassing the browser), then inject it without the
    // Secure flag into the browser context so it is sent on reload.
    const { request: apiRequest } = await import("@playwright/test");
    const apiCtx = await apiRequest.newContext({
      baseURL: process.env["BASE_URL"] ?? "http://localhost:5173",
    });
    const loginResp = await apiCtx.post("/api/v1/auth/token", {
      data: { email: TEST_EMAIL, salasana: TEST_PASSWORD },
    });
    const setCookieHeader = loginResp.headers()["set-cookie"] ?? "";
    const refreshTokenMatch = setCookieHeader.match(/refreshToken=([^;]+)/);
    await apiCtx.dispose();

    // Inject the refresh token without Secure so it is usable over HTTP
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
    }

    // Navigate to root — App.tsx should call /auth/refresh and restore session
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Should NOT redirect to login — stays on / (or /kirjaus if book restored)
    await expect(page).not.toHaveURL("/kirjaudu", { timeout: 10_000 });
  });
});
