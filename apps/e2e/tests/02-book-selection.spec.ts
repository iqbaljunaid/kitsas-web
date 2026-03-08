/**
 * 02-book-selection.spec.ts — Book selection page tests
 *
 * Tests:
 *  - Book list shows at least one book
 *  - Selecting a book navigates to journal entry
 *  - Non-existent book ID shows fallback to book selection
 */
import { test, expect } from "@playwright/test";
import { AloitusSivu } from "../pages/AloitusSivu.js";

test.describe("Book Selection (AloitusSivu)", () => {
  test("shows at least one book after login", async ({ page }) => {
    const sivu = new AloitusSivu(page);
    await sivu.goto();

    // Wait for the book list to load (AloitusSivu renders books in a <ul>)
    await expect(page.getByRole("list")).toBeVisible();
    const items = await page.getByRole("listitem").count();
    expect(items).toBeGreaterThan(0);
  });

  test("clicking a book navigates to journal entry page", async ({ page }) => {
    const sivu = new AloitusSivu(page);
    await sivu.goto();

    // Click the first book button (inside <main>, not the header "Log out" button)
    const firstBookButton = page.locator("main").getByRole("button").first();
    await firstBookButton.click();

    // Should navigate to a book-scoped page
    await expect(page).toHaveURL(/\/(kirjaus|selaus|raportti)/, {
      timeout: 15_000,
    });
  });

  test("sidebar is visible after selecting a book", async ({ page }) => {
    const sivu = new AloitusSivu(page);
    await sivu.goto();

    const firstBookButton = page.locator("main").getByRole("button").first();
    await firstBookButton.click();
    await page.waitForURL(/\/(kirjaus|selaus)/, { timeout: 15_000 });

    // Sidebar navigation should be present
    await expect(page.getByRole("navigation")).toBeVisible();
    await expect(page.getByRole("navigation").getByText("Journal entry")).toBeVisible();
  });

  test("unauthenticated access to / redirects to login", async ({ page }) => {
    // Navigate first so localStorage is accessible, then clear all state
    await page.goto("/");
    await page.context().clearCookies();
    await page.evaluate(() => localStorage.clear());
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    await expect(page).toHaveURL("/kirjaudu");
  });
});
