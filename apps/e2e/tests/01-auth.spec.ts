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
    // Book list should appear
    await expect(page.getByRole("list")).toBeVisible();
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

    // Select the first book
    const firstButton = page.getByRole("button").first();
    await firstButton.click();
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
    // Log in via UI
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.loginAndWait(TEST_EMAIL, TEST_PASSWORD);

    // Reload the page — App.tsx should call /auth/refresh and restore
    await page.reload();
    await page.waitForLoadState("networkidle");

    // Should NOT redirect to login — stays on /
    await expect(page).not.toHaveURL("/kirjaudu");
  });
});
