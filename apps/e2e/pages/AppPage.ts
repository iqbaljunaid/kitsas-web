/**
 * AppPage — base class for all book-scoped pages.
 * Provides sidebar navigation helpers.
 */
import type { Page, Locator } from "@playwright/test";

export class AppPage {
  readonly page: Page;
  readonly nav: Locator;
  readonly logoutButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.nav = page.getByRole("navigation");
    this.logoutButton = page.getByRole("button", { name: "Log out" });
  }

  /** Navigate using the sidebar */
  async navTo(label: string): Promise<void> {
    await this.nav.getByText(label, { exact: true }).click();
    await this.page.waitForLoadState("networkidle");
  }

  async navToJournalEntry(): Promise<void> {
    await this.navTo("Journal entry");
  }

  async navToBrowse(): Promise<void> {
    await this.navTo("Browse");
  }

  async navToInvoicing(): Promise<void> {
    await this.navTo("Invoicing");
  }

  async navToPartners(): Promise<void> {
    await this.navTo("Partners");
  }

  async navToProducts(): Promise<void> {
    await this.navTo("Products");
  }

  async navToVAT(): Promise<void> {
    await this.navTo("VAT");
  }

  async navToReports(): Promise<void> {
    await this.navTo("Reports");
  }

  async navToArchive(): Promise<void> {
    await this.navTo("Archive");
  }

  async navToWorkflow(): Promise<void> {
    await this.navTo("Workflow");
  }

  async navToSettings(): Promise<void> {
    await this.navTo("Settings");
  }

  async logout(): Promise<void> {
    await this.logoutButton.click();
    await this.page.waitForURL("/kirjaudu", { timeout: 10_000 });
  }
}
