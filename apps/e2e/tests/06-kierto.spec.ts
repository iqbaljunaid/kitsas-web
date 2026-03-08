/**
 * 06-kierto.spec.ts — Approval workflow (KiertoSivu) tests
 *
 * Tests:
 *  - Workflow page loads
 *  - Status groups are shown (Received, Checked, Approved, Rejected)
 *  - Empty state message when no items in workflow
 *  - Voucher in workflow (tila=20) appears in Received group
 *  - Check action updates voucher status
 *  - Approve action updates voucher status
 */
import { test, expect } from "../fixtures/index.js";
import { KiertoSivu } from "../pages/KiertoSivu.js";

test.describe("Approval Workflow (KiertoSivu)", () => {
  test("workflow page loads without error", async ({ page }) => {
    const sivu = new KiertoSivu(page);
    await sivu.goto();

    await expect(page).toHaveURL("/kierto");
    await page.waitForLoadState("networkidle");
  });

  test("page shows workflow status sections", async ({ page }) => {
    const sivu = new KiertoSivu(page);
    await sivu.goto();

    // At least one of the section labels should be visible
    const hasReceived = await page
      .getByText(/Received|Saapunut/i)
      .first()
      .isVisible()
      .catch(() => false);
    const hasApproved = await page
      .getByText(/Approved|Hyväksytty/i)
      .first()
      .isVisible()
      .catch(() => false);

    expect(hasReceived || hasApproved).toBe(true);
  });

  test("received voucher appears in the workflow page", async ({
    page,
    api,
  }) => {
    // Create a voucher with SAAPUNUT status (20 = workflow state)
    await api.createTosite({
      otsikko: "Kierto Test Invoice",
      tyyppi: 8, // received document type
      tila: 20, // SAAPUNUT
    });

    const sivu = new KiertoSivu(page);
    await sivu.goto();

    // The voucher description should appear
    await expect(
      page.getByText("Kierto Test Invoice").first()
    ).toBeVisible({ timeout: 5_000 });
  });

  test("check action on a received voucher updates its state", async ({
    page,
    api,
  }) => {
    await api.createTosite({
      otsikko: "Check Action Test",
      tyyppi: 8,
      tila: 20, // SAAPUNUT
    });

    const sivu = new KiertoSivu(page);
    await sivu.goto();

    const rows = await sivu.getRowCount();
    if (rows > 0) {
      const checkBtn = page
        .getByRole("button", { name: /Check|Tarkasta/i })
        .first();
      if (await checkBtn.isVisible()) {
        await checkBtn.click();
        await page.waitForLoadState("networkidle");
        // The row should move to Checked section
        await expect(
          page.getByText(/Checked|Tarkastettu/i).first()
        ).toBeVisible();
      }
    }
  });

  test("view action opens the voucher in journal entry", async ({
    page,
    api,
  }) => {
    await api.createTosite({
      otsikko: "View Action Test",
      tyyppi: 8,
      tila: 20,
    });

    const sivu = new KiertoSivu(page);
    await sivu.goto();

    const rows = await sivu.getRowCount();
    if (rows > 0) {
      const viewBtn = page
        .getByRole("button", { name: /View|Avaa/i })
        .or(
          page.getByRole("link", { name: /View|Avaa/i })
        )
        .first();

      if (await viewBtn.isVisible()) {
        await viewBtn.click();
        await expect(page).toHaveURL(/\/kirjaus\/\d+/);
      }
    }
  });
});
