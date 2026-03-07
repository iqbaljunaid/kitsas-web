/**
 * LaskutusSivu — invoice list (/laskutus)
 */
import type { Page, Locator } from "@playwright/test";
import { AppPage } from "./AppPage.js";

export class LaskutusSivu extends AppPage {
  readonly invoicesTab: Locator;
  readonly draftsTab: Locator;
  readonly allTab: Locator;
  readonly newInvoiceButton: Locator;
  readonly table: Locator;
  readonly rows: Locator;

  constructor(page: Page) {
    super(page);
    this.invoicesTab = page.getByRole("tab", { name: /Invoices/i });
    this.draftsTab = page.getByRole("tab", { name: /Drafts/i });
    this.allTab = page.getByRole("tab", { name: /All/i });
    this.newInvoiceButton = page.getByRole("link", { name: /New invoice/i });
    this.table = page.getByRole("table");
    this.rows = page
      .getByRole("row")
      .filter({ hasNot: page.getByRole("columnheader") });
  }

  async goto(): Promise<void> {
    await this.page.goto("/laskutus");
    await this.page.waitForLoadState("networkidle");
  }

  async clickNewInvoice(): Promise<void> {
    await this.newInvoiceButton.click();
    await this.page.waitForURL("/laskutus/uusi", { timeout: 10_000 });
  }

  async getRowCount(): Promise<number> {
    return this.rows.count();
  }

  async clickRow(index: number): Promise<void> {
    await this.rows.nth(index).click();
    await this.page.waitForURL(/\/laskutus\/\d+/, { timeout: 10_000 });
  }

  /** Click the PDF download button on a row */
  async downloadPdf(rowIndex: number): Promise<string> {
    const downloadPromise = this.page.waitForEvent("download");
    await this.rows
      .nth(rowIndex)
      .getByRole("button", { name: /PDF/i })
      .click();
    const download = await downloadPromise;
    return download.suggestedFilename();
  }

  /** Click the FinVoice download button on a row */
  async downloadFinvoice(rowIndex: number): Promise<string> {
    const downloadPromise = this.page.waitForEvent("download");
    await this.rows
      .nth(rowIndex)
      .getByRole("button", { name: /FinVoice|XML/i })
      .click();
    const download = await downloadPromise;
    return download.suggestedFilename();
  }
}
