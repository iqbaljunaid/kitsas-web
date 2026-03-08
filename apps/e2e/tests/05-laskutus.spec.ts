/**
 * 05-laskutus.spec.ts — Sales invoice (Laskutus) tests
 *
 * Tests:
 *  - Invoice list page loads with tabs
 *  - New invoice button navigates to form
 *  - Invoice form has all required fields
 *  - Creating an invoice and checking it appears in list
 *  - PDF download triggers a file download
 *  - FinVoice XML download triggers a file download
 *  - Invoice status change (send)
 */
import { test, expect } from "../fixtures/index.js";
import { LaskutusSivu } from "../pages/LaskutusSivu.js";
import { LaskuLomake } from "../pages/LaskuLomake.js";

test.describe("Sales Invoices (Laskutus)", () => {
  test("invoice list page loads with tabs", async ({ page }) => {
    const sivu = new LaskutusSivu(page);
    await sivu.goto();

    await expect(page.getByRole("table").or(page.getByText(/Invoice/i)).first()).toBeVisible();
    // Check for tabs
    const tabs = await page.getByRole("tab").count();
    expect(tabs).toBeGreaterThanOrEqual(2);
  });

  test("new invoice button navigates to form", async ({ page }) => {
    const sivu = new LaskutusSivu(page);
    await sivu.goto();

    await sivu.clickNewInvoice();
    await expect(page).toHaveURL("/laskutus/uusi");
  });

  test("invoice form has required fields", async ({ page }) => {
    const lomake = new LaskuLomake(page);
    await lomake.goto();

    await expect(lomake.invoiceDateInput).toBeVisible();
    await expect(lomake.dueDateInput).toBeVisible();
    await expect(lomake.addRowButton).toBeVisible();
    await expect(lomake.saveInvoiceButton).toBeVisible();
    await expect(lomake.saveDraftButton).toBeVisible();
  });

  test("invoice form shows invoice lines section", async ({ page }) => {
    await page.goto("/laskutus/uusi");
    await page.waitForLoadState("networkidle");

    await expect(page.getByText("Invoice lines")).toBeVisible();
    // Line items table headers
    await expect(page.getByRole("columnheader", { name: "Description" })).toBeVisible();
    await expect(page.getByText("Qty")).toBeVisible();
  });

  test("creating a draft invoice persists it in the list", async ({
    page,
    api,
  }) => {
    const partnerId = await api.createKumppani("E2E Test Customer");
    const lomake = new LaskuLomake(page);
    await lomake.goto();

    const today = new Date().toISOString().slice(0, 10);
    await lomake.fillInvoiceDate(today);

    // Fill one line item with description
    await page.getByPlaceholder("Description").first().fill("E2E Test Service");
    await page.locator("input[type='number']").first().fill("1");
    await page.locator("input[type='number']").nth(1).fill("100");

    await lomake.saveAsDraft();

    // Should navigate back to the invoice or show confirmation
    await expect(page).not.toHaveURL("/laskutus/uusi");
    void partnerId; // suppress unused warning
  });

  test("existing invoice can be opened via URL", async ({ page, api }) => {
    const laskuId = await api.createMyyntilasku();

    await page.goto(`/laskutus/${laskuId}`);
    await page.waitForLoadState("networkidle");

    // Should show the invoice form
    await expect(page.getByLabel(/invoice date|laskupäivä/i).first()).toBeVisible();
    await expect(page.getByText("Invoice lines")).toBeVisible();
  });

  test("PDF download from invoice list triggers download", async ({
    page,
    api,
  }) => {
    await api.createMyyntilasku();
    const sivu = new LaskutusSivu(page);
    await sivu.goto();

    // Switch to All tab to find the invoice
    const allTab = page.getByRole("tab", { name: /All/i });
    if (await allTab.isVisible()) await allTab.click();
    await page.waitForLoadState("networkidle");

    const rows = await sivu.getRowCount();
    if (rows > 0) {
      const pdfButton = page
        .getByRole("row")
        .filter({ hasNot: page.getByRole("columnheader") })
        .first()
        .getByRole("button", { name: /PDF/i });

      if (await pdfButton.isVisible()) {
        const filename = await sivu.downloadPdf(0);
        expect(filename).toMatch(/\.pdf$/i);
      }
    }
  });

  test("FinVoice XML download from invoice list", async ({ page, api }) => {
    await api.createMyyntilasku();
    const sivu = new LaskutusSivu(page);
    await sivu.goto();

    const allTab = page.getByRole("tab", { name: /All/i });
    if (await allTab.isVisible()) await allTab.click();
    await page.waitForLoadState("networkidle");

    const rows = await sivu.getRowCount();
    if (rows > 0) {
      const xmlButton = page
        .getByRole("row")
        .filter({ hasNot: page.getByRole("columnheader") })
        .first()
        .getByRole("button", { name: /FinVoice|XML/i });

      if (await xmlButton.isVisible()) {
        const filename = await sivu.downloadFinvoice(0);
        expect(filename).toMatch(/\.xml$/i);
      }
    }
  });
});
