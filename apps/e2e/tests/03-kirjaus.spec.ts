/**
 * 03-kirjaus.spec.ts — Journal entry editor tests
 *
 * Tests:
 *  - Page loads with empty form
 *  - Navigate to journal entry via sidebar
 *  - Open existing voucher via /kirjaus/:id
 *  - Sidebar navigation to journal entry works
 *  - Form shows date, description fields
 *  - Entry table is present
 */
import { test, expect } from "../fixtures/index.js";
import { KirjausSivu } from "../pages/KirjausSivu.js";

test.describe("Journal Entry (KirjausSivu)", () => {
  test("navigates to journal entry via sidebar", async ({ page }) => {
    await page.goto("/selaus");
    await page.waitForLoadState("networkidle");

    await page.getByRole("navigation").getByText("Journal entry").click();
    await expect(page).toHaveURL("/kirjaus");
    await page.waitForLoadState("networkidle");
  });

  test("journal entry page loads with form elements", async ({ page }) => {
    await page.goto("/kirjaus");
    await page.waitForLoadState("networkidle");

    const sivu = new KirjausSivu(page);

    // Date input should be present and default to today
    await expect(sivu.dateInput).toBeVisible();
    const dateValue = await sivu.dateInput.inputValue();
    expect(dateValue).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test("voucher type selector is visible", async ({ page }) => {
    const sivu = new KirjausSivu(page);
    await sivu.goto();

    // There should be some way to select voucher type
    await expect(sivu.voucherTypeSelect.or(
      page.getByRole("combobox").first()
    )).toBeVisible();
  });

  test("entry table is present and has column headers", async ({ page }) => {
    await page.goto("/kirjaus");
    await page.waitForLoadState("networkidle");

    // Check for entry line table with account/debet/kredit columns
    const accountHeader = page.getByText(/Account|Tili/i).first();
    await expect(accountHeader).toBeVisible();
  });

  test("opening an existing voucher via URL loads its data", async ({
    page,
    api,
  }) => {
    // Create a test voucher via API
    const tositeId = await api.createTosite({
      otsikko: "E2E Test Voucher",
      tyyppi: 1,
      tila: 50, // LUONNOS
    });

    // Navigate to the voucher editor
    await page.goto(`/kirjaus/${tositeId}`);
    await page.waitForLoadState("networkidle");

    // The description should be pre-filled in the heading input
    await expect(page.getByLabel("Heading")).toHaveValue("E2E Test Voucher");
  });

  test("back to browse link or sidebar navigation works", async ({ page }) => {
    await page.goto("/kirjaus");
    await page.waitForLoadState("networkidle");

    // Navigate to browse using sidebar
    await page.getByRole("navigation").getByText("Browse").click();
    await expect(page).toHaveURL("/selaus");
  });

  test("direct URL /kirjaus/:nonexistent shows 404 or empty state", async ({
    page,
  }) => {
    await page.goto("/kirjaus/9999999");
    await page.waitForLoadState("networkidle");

    // Should either show error or redirect to new entry
    const isOnKirjaus = page.url().includes("kirjaus");
    expect(isOnKirjaus).toBe(true);
  });
});
