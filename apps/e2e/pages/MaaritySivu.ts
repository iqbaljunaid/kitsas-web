/**
 * MaaritySivu — settings page (/maaritys) with 5 tabs
 */
import type { Page, Locator } from "@playwright/test";
import { AppPage } from "./AppPage.js";

export class MaaritySivu extends AppPage {
  readonly companyInfoTab: Locator;
  readonly chartTab: Locator;
  readonly fiscalYearsTab: Locator;
  readonly closingTab: Locator;
  readonly importTab: Locator;

  // Company info fields
  readonly companyNameInput: Locator;
  readonly vatNumberInput: Locator;
  readonly ibanInput: Locator;
  readonly saveCompanyButton: Locator;

  // Closing wizard
  readonly closingLaskelmaButton: Locator;
  readonly closeTilit: Locator;
  readonly lockButton: Locator;

  // Import
  readonly kitsasFileInput: Locator;
  readonly importButton: Locator;

  constructor(page: Page) {
    super(page);
    this.companyInfoTab = page.getByRole("tab", {
      name: /Company info|Yritystiedot/i,
    });
    this.chartTab = page.getByRole("tab", {
      name: /Chart of accounts|Tilikartta/i,
    });
    this.fiscalYearsTab = page.getByRole("tab", {
      name: /Fiscal years|Tilikaudet/i,
    });
    this.closingTab = page.getByRole("tab", {
      name: /Closing|Tilinpäätös/i,
    });
    this.importTab = page.getByRole("tab", {
      name: /Import|Tuonti/i,
    });

    this.companyNameInput = page.getByLabel(/company name|nimi/i).first();
    this.vatNumberInput = page.getByLabel(/Y-tunnus|VAT/i).first();
    this.ibanInput = page.getByLabel(/IBAN/i).first();
    this.saveCompanyButton = page.getByRole("button", { name: /Save|Tallenna/i }).first();

    this.closingLaskelmaButton = page.getByRole("button", {
      name: /Calculate|Preview/i,
    });
    this.closeTilit = page.getByRole("button", {
      name: /Close accounts|Sulje tilit/i,
    });
    this.lockButton = page.getByRole("button", { name: /Lock|Lukitse/i });

    this.kitsasFileInput = page.locator("input[type='file']").first();
    this.importButton = page.getByRole("button", { name: /Import|Tuo/i }).last();
  }

  async goto(): Promise<void> {
    await this.page.goto("/maaritys");
    await this.page.waitForLoadState("networkidle");
  }

  async openCompanyInfo(): Promise<void> {
    await this.companyInfoTab.click();
    await this.page.waitForLoadState("networkidle");
  }

  async openFiscalYears(): Promise<void> {
    await this.fiscalYearsTab.click();
    await this.page.waitForLoadState("networkidle");
  }

  async openClosing(): Promise<void> {
    await this.closingTab.click();
    await this.page.waitForLoadState("networkidle");
  }

  async openImport(): Promise<void> {
    await this.importTab.click();
    await this.page.waitForLoadState("networkidle");
  }

  async saveCompanyInfo(data: {
    nimi?: string;
    ytunnus?: string;
    iban?: string;
  }): Promise<void> {
    if (data.nimi) await this.companyNameInput.fill(data.nimi);
    if (data.ytunnus) await this.vatNumberInput.fill(data.ytunnus);
    if (data.iban) await this.ibanInput.fill(data.iban);
    await this.saveCompanyButton.click();
    await this.page.waitForLoadState("networkidle");
  }
}
