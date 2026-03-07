/**
 * AlvSivu — VAT declaration page (/alv)
 */
import type { Page, Locator } from "@playwright/test";
import { AppPage } from "./AppPage.js";

export class AlvSivu extends AppPage {
  readonly periodFromInput: Locator;
  readonly periodToInput: Locator;
  readonly calculateButton: Locator;
  readonly saveButton: Locator;
  readonly submitButton: Locator;
  readonly breakdownTable: Locator;
  readonly declarationHistory: Locator;
  readonly totalPayable: Locator;

  constructor(page: Page) {
    super(page);
    this.periodFromInput = page
      .getByLabel(/from|alku|start/i)
      .first();
    this.periodToInput = page.getByLabel(/to|loppu|end/i).first();
    this.calculateButton = page.getByRole("button", {
      name: /Calculate|Laske/i,
    });
    this.saveButton = page.getByRole("button", {
      name: /Save declaration|Tallenna/i,
    });
    this.submitButton = page.getByRole("button", {
      name: /Submit to|Ilmoita/i,
    });
    this.breakdownTable = page.getByRole("table").first();
    this.declarationHistory = page.getByRole("table").last();
    this.totalPayable = page
      .locator("[data-payable], .payable-total")
      .first();
  }

  async goto(): Promise<void> {
    await this.page.goto("/alv");
    await this.page.waitForLoadState("networkidle");
  }

  async setPeriod(from: string, to: string): Promise<void> {
    await this.periodFromInput.fill(from);
    await this.periodToInput.fill(to);
  }

  async calculate(): Promise<void> {
    await this.calculateButton.click();
    await this.page.waitForLoadState("networkidle");
  }

  async saveDeclaration(): Promise<void> {
    await this.saveButton.click();
    await this.page.waitForLoadState("networkidle");
  }

  async getBreakdownRowCount(): Promise<number> {
    return this.breakdownTable
      .getByRole("row")
      .filter({ hasNot: this.page.getByRole("columnheader") })
      .count();
  }
}
