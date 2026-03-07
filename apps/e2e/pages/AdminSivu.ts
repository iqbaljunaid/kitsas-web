/**
 * AdminSivu — admin panel (/admin)
 */
import type { Page, Locator } from "@playwright/test";

export class AdminSivu {
  readonly page: Page;
  readonly usersTab: Locator;
  readonly booksTab: Locator;
  readonly newUserButton: Locator;
  readonly newBookButton: Locator;
  readonly userRows: Locator;
  readonly bookRows: Locator;
  readonly modal: Locator;

  // User form
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly adminCheckbox: Locator;
  readonly saveUserButton: Locator;

  // Book form
  readonly bookNameInput: Locator;
  readonly bookTypeSelect: Locator;
  readonly fiscalStartInput: Locator;
  readonly fiscalEndInput: Locator;
  readonly saveBookButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.usersTab = page.getByRole("tab", { name: /Users|Käyttäjät/i });
    this.booksTab = page.getByRole("tab", { name: /Books|Kirjanpidot/i });
    this.newUserButton = page.getByRole("button", {
      name: /New user|Uusi käyttäjä/i,
    });
    this.newBookButton = page.getByRole("button", {
      name: /New ledger|Uusi kirjanpito/i,
    });
    this.userRows = page
      .locator("[data-testid='user-table'], table")
      .first()
      .getByRole("row")
      .filter({ hasNot: page.getByRole("columnheader") });
    this.bookRows = page
      .locator("[data-testid='book-table'], table")
      .last()
      .getByRole("row")
      .filter({ hasNot: page.getByRole("columnheader") });
    this.modal = page.getByRole("dialog");

    this.emailInput = this.modal
      .getByLabel(/Email/i)
      .or(page.getByLabel(/Email/i).first());
    this.passwordInput = this.modal
      .getByLabel(/Password/i)
      .or(page.getByLabel(/Password/i).first());
    this.adminCheckbox = this.modal
      .getByLabel(/Admin/i)
      .or(page.getByLabel(/Admin/i));
    this.saveUserButton = this.modal.getByRole("button", {
      name: /Save|Create/i,
    });

    this.bookNameInput = page.getByLabel(/book name|nimi/i).first();
    this.bookTypeSelect = page.getByLabel(/type|tyyppi/i).first();
    this.fiscalStartInput = page.getByLabel(/start|alkaa/i).first();
    this.fiscalEndInput = page.getByLabel(/end|loppuu/i).first();
    this.saveBookButton = page.getByRole("button", {
      name: /Create ledger|Luo kirjanpito/i,
    });
  }

  async goto(): Promise<void> {
    await this.page.goto("/admin");
    await this.page.waitForLoadState("networkidle");
  }

  async switchToUsers(): Promise<void> {
    await this.usersTab.click();
    await this.page.waitForLoadState("networkidle");
  }

  async switchToBooks(): Promise<void> {
    await this.booksTab.click();
    await this.page.waitForLoadState("networkidle");
  }

  async getUserCount(): Promise<number> {
    return this.userRows.count();
  }

  async getBookCount(): Promise<number> {
    return this.bookRows.count();
  }

  async createUser(email: string, password: string, isAdmin = false): Promise<void> {
    await this.newUserButton.click();
    await this.modal.waitFor({ state: "visible" });
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    if (isAdmin) await this.adminCheckbox.check();
    await this.saveUserButton.click();
    await this.modal.waitFor({ state: "hidden" });
    await this.page.waitForLoadState("networkidle");
  }

  async deleteUser(rowIndex: number): Promise<void> {
    await this.userRows
      .nth(rowIndex)
      .getByRole("button", { name: /Delete|Poista/i })
      .click();
    await this.page.waitForLoadState("networkidle");
  }
}
