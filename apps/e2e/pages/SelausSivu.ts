/**
 * SelausSivu — voucher browser (/selaus)
 */
import type { Page, Locator } from "@playwright/test";
import { AppPage } from "./AppPage.js";

export class SelausSivu extends AppPage {
  readonly accountedTab: Locator;
  readonly draftsTab: Locator;
  readonly receivedTab: Locator;
  readonly allTab: Locator;
  readonly dateFromInput: Locator;
  readonly dateToInput: Locator;
  readonly table: Locator;
  readonly rows: Locator;
  readonly paginationInfo: Locator;

  constructor(page: Page) {
    super(page);
    this.accountedTab = page.getByRole("tab", { name: /Accounted|Kirjanpidossa/i });
    this.draftsTab = page.getByRole("tab", { name: /Drafts|Luonnokset/i });
    this.receivedTab = page.getByRole("tab", { name: /Received|Saapuneet/i });
    this.allTab = page.getByRole("tab", { name: /All|Kaikki/i });
    this.dateFromInput = page.getByLabel(/from|alku/i).first();
    this.dateToInput = page.getByLabel(/to|loppu/i).first();
    this.table = page.getByRole("table");
    this.rows = page.getByRole("row").filter({ hasNot: page.getByRole("columnheader") });
    this.paginationInfo = page.locator(".pagination-info, [data-testid='pagination']");
  }

  async goto(): Promise<void> {
    await this.page.goto("/selaus");
    await this.page.waitForLoadState("networkidle");
  }

  async clickRow(index: number): Promise<void> {
    await this.rows.nth(index).click();
    await this.page.waitForURL(/\/kirjaus\/\d+/, { timeout: 10_000 });
  }

  async getRowCount(): Promise<number> {
    return this.rows.count();
  }

  async filterByDateRange(from: string, to: string): Promise<void> {
    await this.dateFromInput.fill(from);
    await this.dateToInput.fill(to);
    await this.page.waitForLoadState("networkidle");
  }

  async getFirstRowText(): Promise<string> {
    return this.rows.first().innerText();
  }

  /** Click a column header to sort */
  async sortByColumn(columnName: string): Promise<void> {
    await this.page
      .getByRole("columnheader", { name: columnName })
      .click();
    await this.page.waitForLoadState("networkidle");
  }
}
