/**
 * KumppaniSivu — partners page (/kumppanit)
 */
import type { Page, Locator } from "@playwright/test";
import { AppPage } from "./AppPage.js";

export class KumppaniSivu extends AppPage {
  readonly allTab: Locator;
  readonly customersTab: Locator;
  readonly suppliersTab: Locator;
  readonly newButton: Locator;
  readonly searchInput: Locator;
  readonly rows: Locator;
  readonly modal: Locator;
  readonly nameInput: Locator;
  readonly vatInput: Locator;
  readonly saveButton: Locator;
  readonly closeButton: Locator;

  constructor(page: Page) {
    super(page);
    this.allTab = page.getByRole("tab", { name: /All|Kaikki/i });
    this.customersTab = page.getByRole("tab", { name: /Customers|Asiakkaat/i });
    this.suppliersTab = page.getByRole("tab", {
      name: /Suppliers|Toimittajat/i,
    });
    this.newButton = page.getByRole("button", {
      name: /New partner|Uusi kumppani/i,
    });
    this.searchInput = page.getByPlaceholder(/search|hae/i);
    this.rows = page
      .getByRole("row")
      .filter({ hasNot: page.getByRole("columnheader") });
    this.modal = page.getByRole("dialog");
    this.nameInput = this.modal.getByLabel(/name|nimi/i).first();
    this.vatInput = this.modal.getByLabel(/Y-tunnus|VAT/i).first();
    this.saveButton = this.modal.getByRole("button", { name: /Save|Tallenna/i });
    this.closeButton = this.modal.getByRole("button", {
      name: /Cancel|Peruuta|Close/i,
    });
  }

  async goto(): Promise<void> {
    await this.page.goto("/kumppanit");
    await this.page.waitForLoadState("networkidle");
  }

  async openNewPartnerModal(): Promise<void> {
    await this.newButton.click();
    await this.modal.waitFor({ state: "visible" });
  }

  async createPartner(nimi: string, alvtunnus?: string): Promise<void> {
    await this.openNewPartnerModal();
    await this.nameInput.fill(nimi);
    if (alvtunnus) await this.vatInput.fill(alvtunnus);
    await this.saveButton.click();
    await this.modal.waitFor({ state: "hidden" });
    await this.page.waitForLoadState("networkidle");
  }

  async searchPartner(query: string): Promise<void> {
    await this.searchInput.fill(query);
    await this.page.waitForTimeout(500); // debounce
  }

  async getRowCount(): Promise<number> {
    return this.rows.count();
  }

  async getFirstRowName(): Promise<string> {
    return this.rows.first().getByRole("cell").first().innerText();
  }

  async deletePartner(rowIndex: number): Promise<void> {
    await this.rows
      .nth(rowIndex)
      .getByRole("button", { name: /Delete|Poista/i })
      .click();
    await this.page.waitForLoadState("networkidle");
  }
}
