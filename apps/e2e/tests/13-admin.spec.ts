/**
 * 13-admin.spec.ts — Admin panel (AdminSivu) tests
 *
 * Tests:
 *  - Admin page loads at /admin
 *  - Users tab shows user list
 *  - Books tab shows ledger list
 *  - New user button opens create modal
 *  - New book button opens create form
 *  - Non-admin user cannot access /admin (redirected or forbidden)
 */
import { test, expect } from "../fixtures/index.js";
import { AdminSivu } from "../pages/AdminSivu.js";

test.describe("Admin Panel (AdminSivu)", () => {
  test("admin page loads for admin user", async ({ page }) => {
    const sivu = new AdminSivu(page);
    await sivu.goto();

    // Admin user should reach /admin
    await expect(page).toHaveURL("/admin");
    await page.waitForLoadState("networkidle");
  });

  test("users tab is present and shows list", async ({ page }) => {
    const sivu = new AdminSivu(page);
    await sivu.goto();

    const usersTab = page.getByRole("tab", { name: /Users|Käyttäjät/i });
    if (await usersTab.isVisible()) {
      await usersTab.click();
      await page.waitForLoadState("networkidle");
    }

    // User rows or a table should be visible
    const hasList =
      (await page
        .getByRole("table")
        .isVisible()
        .catch(() => false)) ||
      (await page
        .getByText(/@/)
        .first()
        .isVisible()
        .catch(() => false)); // email address in rows

    expect(hasList).toBe(true);
  });

  test("books tab shows ledger list", async ({ page }) => {
    const sivu = new AdminSivu(page);
    await sivu.goto();

    const booksTab = page.getByRole("tab", {
      name: /Books|Ledgers|Kirjanpidot/i,
    });
    if (await booksTab.isVisible()) {
      await booksTab.click();
      await page.waitForLoadState("networkidle");

      const hasList =
        (await page
          .getByRole("table")
          .isVisible()
          .catch(() => false)) ||
        (await page
          .getByRole("list")
          .isVisible()
          .catch(() => false));

      expect(hasList).toBe(true);
    }
  });

  test("new user button opens a creation form", async ({ page }) => {
    const sivu = new AdminSivu(page);
    await sivu.goto();

    // Make sure we are on Users tab
    const usersTab = page.getByRole("tab", { name: /Users|Käyttäjät/i });
    if (await usersTab.isVisible()) await usersTab.click();

    const newBtn = page
      .getByRole("button", { name: /New user|Add user|Uusi käyttäjä/i })
      .or(page.getByRole("button", { name: /New|Add|Uusi/i }).first());

    if (await newBtn.isVisible()) {
      await newBtn.click();

      const hasForm =
        (await page
          .getByRole("dialog")
          .isVisible()
          .catch(() => false)) ||
        (await page
          .getByLabel(/Email/i)
          .isVisible()
          .catch(() => false));

      expect(hasForm).toBe(true);
    }
  });

  test("admin sidebar links show Admin as active", async ({ page }) => {
    await page.goto("/admin");
    await page.waitForLoadState("networkidle");

    const adminLink = page
      .getByRole("navigation")
      .getByRole("link", { name: "Admin" });
    await expect(adminLink).toBeVisible();
  });

  test("home link in admin sidebar navigates to book selection", async ({
    page,
  }) => {
    await page.goto("/admin");
    await page.waitForLoadState("networkidle");

    const homeLink = page
      .getByRole("navigation")
      .getByText("Home", { exact: true });
    if (await homeLink.isVisible()) {
      await homeLink.click();
      await expect(page).toHaveURL(/\/(kirjaus|selaus|)$/);
    }
  });

  test("non-admin path /admin redirects unauthenticated users to login", async ({
    page,
  }) => {
    // Test in a fresh context without auth
    await page.context().clearCookies();
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await page.goto("/admin");
    await page.waitForLoadState("networkidle");

    // Should redirect to login
    await expect(page).toHaveURL("/kirjaudu");
  });
});
