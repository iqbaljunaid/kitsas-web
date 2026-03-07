/**
 * KirjausSivu — journal entry editor page (/kirjaus, /kirjaus/:id)
 */
import type { Page, Locator } from "@playwright/test";
import { AppPage } from "./AppPage.js";

export class KirjausSivu extends AppPage {
  readonly dateInput: Locator;
  readonly descriptionInput: Locator;
  readonly saveButton: Locator;
  readonly saveDraftButton: Locator;
  readonly addLineButton: Locator;
  readonly debitTotal: Locator;
  readonly creditTotal: Locator;
  readonly voucherTypeSelect: Locator;
  readonly attachmentsPanel: Locator;

  constructor(page: Page) {
    super(page);
    this.dateInput = page.getByLabel("Date").first();
    this.descriptionInput = page.getByLabel(/description|otsikko/i).first();
    this.saveButton = page.getByRole("button", { name: /Save|Tallenna/i }).first();
    this.saveDraftButton = page.getByRole("button", {
      name: /Save.*draft|Luonnos/i,
    });
    this.addLineButton = page.getByRole("button", { name: /Add.*line|Lisää rivi/i });
    this.debitTotal = page.locator("[data-debet-total], .debet-total").first();
    this.creditTotal = page.locator("[data-kredit-total], .kredit-total").first();
    this.voucherTypeSelect = page.getByRole("combobox").first();
    this.attachmentsPanel = page.locator(
      "[data-testid='liitteet-paneeli'], .liitteet"
    );
  }

  async goto(id?: number): Promise<void> {
    await this.page.goto(id ? `/kirjaus/${id}` : "/kirjaus");
    await this.page.waitForLoadState("networkidle");
  }

  /** Fill the entry date */
  async setDate(date: string): Promise<void> {
    await this.dateInput.fill(date);
    await this.dateInput.blur();
  }

  /** Fill the voucher description */
  async setDescription(text: string): Promise<void> {
    await this.descriptionInput.fill(text);
  }

  /** Fill an entry line's account number */
  async setLineAccount(lineIndex: number, accountNumber: string): Promise<void> {
    const accountInputs = this.page.getByPlaceholder(/account|tili/i);
    await accountInputs.nth(lineIndex).fill(accountNumber);
    await accountInputs.nth(lineIndex).blur();
  }

  /** Fill debit amount for a line */
  async setLineDebit(lineIndex: number, amount: string): Promise<void> {
    const debetInputs = this.page.locator(
      "input[name*='debet'], input[placeholder*='Debet'], input[placeholder*='debet']"
    );
    await debetInputs.nth(lineIndex).fill(amount);
  }

  /** Fill credit amount for a line */
  async setLineCredit(lineIndex: number, amount: string): Promise<void> {
    const kreditInputs = this.page.locator(
      "input[name*='kredit'], input[placeholder*='Kredit'], input[placeholder*='kredit']"
    );
    await kreditInputs.nth(lineIndex).fill(amount);
  }

  async save(): Promise<void> {
    await this.saveButton.click();
    await this.page.waitForLoadState("networkidle");
  }

  async isBalanced(): Promise<boolean> {
    // The save button should be enabled when debit == credit
    const disabled = await this.saveButton.getAttribute("disabled");
    return disabled === null;
  }

  async getPageTitle(): Promise<string> {
    return this.page.getByRole("heading").first().innerText();
  }
}
