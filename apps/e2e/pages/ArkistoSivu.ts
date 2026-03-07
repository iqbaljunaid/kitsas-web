/**
 * ArkistoSivu — archive and fiscal year management (/arkisto)
 */
import type { Page, Locator } from "@playwright/test";
import { AppPage } from "./AppPage.js";

export class ArkistoSivu extends AppPage {
  readonly fiscalYearList: Locator;
  readonly downloadButtons: Locator;
  readonly lockButtons: Locator;
  readonly unlockButtons: Locator;

  constructor(page: Page) {
    super(page);
    this.fiscalYearList = page.getByRole("list").first();
    this.downloadButtons = page.getByRole("button", {
      name: /Download|Lataa/i,
    });
    this.lockButtons = page.getByRole("button", {
      name: /Lock|Lukitse/i,
    });
    this.unlockButtons = page.getByRole("button", {
      name: /Unlock|Avaa/i,
    });
  }

  async goto(): Promise<void> {
    await this.page.goto("/arkisto");
    await this.page.waitForLoadState("networkidle");
  }

  async downloadArchive(index = 0): Promise<string> {
    const downloadPromise = this.page.waitForEvent("download");
    await this.downloadButtons.nth(index).click();
    const dl = await downloadPromise;
    return dl.suggestedFilename();
  }

  async getFiscalYearCount(): Promise<number> {
    return this.fiscalYearList.getByRole("listitem").count();
  }

  async lockFiscalYear(index = 0): Promise<void> {
    await this.lockButtons.nth(index).click();
    await this.page.waitForLoadState("networkidle");
  }

  async unlockFiscalYear(index = 0): Promise<void> {
    await this.unlockButtons.nth(index).click();
    await this.page.waitForLoadState("networkidle");
  }
}
