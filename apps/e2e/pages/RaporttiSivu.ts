/**
 * RaporttiSivu — financial report viewer (/raportti)
 */
import type { Page, Locator } from "@playwright/test";
import { AppPage } from "./AppPage.js";

export class RaporttiSivu extends AppPage {
  readonly reportSelect: Locator;
  readonly dateFromInput: Locator;
  readonly dateToInput: Locator;
  readonly runButton: Locator;
  readonly csvButton: Locator;
  readonly pdfButton: Locator;
  readonly reportTable: Locator;
  readonly reportTitle: Locator;

  constructor(page: Page) {
    super(page);
    this.reportSelect = page.getByRole("combobox", { name: /report|raportti/i }).or(
      page.getByRole("combobox").first()
    );
    this.dateFromInput = page.getByLabel(/from|alku/i).first();
    this.dateToInput = page.getByLabel(/to|loppu/i).first();
    this.runButton = page.getByRole("button", { name: /Run|Suorita|Show/i });
    this.csvButton = page.getByRole("button", { name: /CSV/i });
    this.pdfButton = page.getByRole("button", { name: /PDF/i });
    this.reportTable = page.locator(".report-table, table").first();
    this.reportTitle = page.getByRole("heading", { level: 2 }).first();
  }

  async goto(): Promise<void> {
    await this.page.goto("/raportti");
    await this.page.waitForLoadState("networkidle");
  }

  async selectReport(name: string): Promise<void> {
    await this.reportSelect.selectOption({ label: name });
    await this.page.waitForLoadState("networkidle");
  }

  async setDateRange(from: string, to: string): Promise<void> {
    await this.dateFromInput.fill(from);
    await this.dateToInput.fill(to);
  }

  async runReport(): Promise<void> {
    await this.runButton.click();
    await this.page.waitForLoadState("networkidle");
  }

  async downloadCsv(): Promise<string> {
    const downloadPromise = this.page.waitForEvent("download");
    await this.csvButton.click();
    const dl = await downloadPromise;
    return dl.suggestedFilename();
  }

  async downloadPdf(): Promise<string> {
    const downloadPromise = this.page.waitForEvent("download");
    await this.pdfButton.click();
    const dl = await downloadPromise;
    return dl.suggestedFilename();
  }

  async getReportRowCount(): Promise<number> {
    return this.reportTable
      .getByRole("row")
      .filter({ hasNot: this.page.getByRole("columnheader") })
      .count();
  }

  async getReportTitle(): Promise<string> {
    return this.reportTitle.innerText().catch(() => "");
  }

  /** Click a drill-down row to expand account details */
  async expandRow(rowText: string): Promise<void> {
    await this.page.getByText(rowText).first().click();
    await this.page.waitForTimeout(300);
  }
}
