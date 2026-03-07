/**
 * TuotteetSivu — product catalog (/tuotteet)
 */
import type { Page, Locator } from "@playwright/test";
import { AppPage } from "./AppPage.js";

export class TuotteetSivu extends AppPage {
  readonly newButton: Locator;
  readonly rows: Locator;
  readonly modal: Locator;
  readonly nameInput: Locator;
  readonly priceInput: Locator;
  readonly vatInput: Locator;
  readonly saveButton: Locator;

  constructor(page: Page) {
    super(page);
    this.newButton = page.getByRole("button", {
      name: /New product|Uusi tuote/i,
    });
    this.rows = page
      .getByRole("row")
      .filter({ hasNot: page.getByRole("columnheader") });
    this.modal = page.getByRole("dialog");
    this.nameInput = page.getByLabel(/name|nimi|nimike/i).first();
    this.priceInput = page.getByLabel(/price|hinta/i).first();
    this.vatInput = page.getByLabel(/VAT|alv/i).first();
    this.saveButton = page.getByRole("button", { name: /Save|Tallenna/i }).last();
  }

  async goto(): Promise<void> {
    await this.page.goto("/tuotteet");
    await this.page.waitForLoadState("networkidle");
  }

  async createProduct(data: {
    nimike: string;
    hinta?: string;
    alv?: string;
  }): Promise<void> {
    await this.newButton.click();
    await this.page.waitForTimeout(300);
    await this.nameInput.fill(data.nimike);
    if (data.hinta) await this.priceInput.fill(data.hinta);
    if (data.alv) await this.vatInput.fill(data.alv);
    await this.saveButton.click();
    await this.page.waitForLoadState("networkidle");
  }

  async getRowCount(): Promise<number> {
    return this.rows.count();
  }

  async getProductNames(): Promise<string[]> {
    const namesCells = await this.rows
      .getByRole("cell")
      .first()
      .all();
    return Promise.all(namesCells.map((c) => c.innerText()));
  }

  async deleteProduct(rowIndex: number): Promise<void> {
    await this.rows
      .nth(rowIndex)
      .getByRole("button", { name: /Delete|Poista/i })
      .click();
    await this.page.waitForLoadState("networkidle");
  }
}
