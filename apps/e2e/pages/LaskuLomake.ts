/**
 * LaskuLomake — invoice creation/edit form (/laskutus/uusi, /laskutus/:id)
 */
import type { Page, Locator } from "@playwright/test";
import { AppPage } from "./AppPage.js";

export class LaskuLomake extends AppPage {
  readonly customerSearch: Locator;
  readonly invoiceDateInput: Locator;
  readonly dueDateInput: Locator;
  readonly referenceInput: Locator;
  readonly addRowButton: Locator;
  readonly saveInvoiceButton: Locator;
  readonly saveDraftButton: Locator;
  readonly saveSendButton: Locator;
  readonly netTotal: Locator;
  readonly vatTotal: Locator;
  readonly grossTotal: Locator;
  readonly errorMessage: Locator;

  constructor(page: Page) {
    super(page);
    this.customerSearch = page
      .getByLabel(/customer|asiakas/i)
      .or(page.getByPlaceholder(/search customer|hae asiakas/i))
      .first();
    this.invoiceDateInput = page.getByLabel(/invoice date|laskupäivä/i).first();
    this.dueDateInput = page.getByLabel(/due date|eräpäivä/i).first();
    this.referenceInput = page.getByLabel(/reference|viite/i).first();
    this.addRowButton = page.getByRole("button", { name: /Add row|Lisää rivi/i });
    this.saveInvoiceButton = page.getByRole("button", { name: /Save invoice/i });
    this.saveDraftButton = page.getByRole("button", { name: /Save as draft/i });
    this.saveSendButton = page.getByRole("button", { name: /Save.*send/i });
    this.netTotal = page.locator("[data-netto], .netto-total").first();
    this.vatTotal = page.locator("[data-alv], .alv-total").first();
    this.grossTotal = page.locator("[data-brutto], .brutto-total").first();
    this.errorMessage = page.locator(".error-message, [role='alert']").first();
  }

  async goto(id?: number): Promise<void> {
    await this.page.goto(id ? `/laskutus/${id}` : "/laskutus/uusi");
    await this.page.waitForLoadState("networkidle");
  }

  async fillCustomer(name: string): Promise<void> {
    await this.customerSearch.fill(name);
    // Wait for autocomplete dropdown
    await this.page.waitForTimeout(500);
    const option = this.page.getByRole("option", { name }).or(
      this.page.getByText(name).first()
    );
    const isVisible = await option.isVisible().catch(() => false);
    if (isVisible) await option.click();
  }

  async fillInvoiceDate(date: string): Promise<void> {
    await this.invoiceDateInput.fill(date);
    await this.invoiceDateInput.blur();
  }

  async fillDueDate(date: string): Promise<void> {
    await this.dueDateInput.fill(date);
    await this.dueDateInput.blur();
  }

  async fillLineItem(
    index: number,
    data: {
      description?: string;
      qty?: string;
      unitPrice?: string;
      vatPct?: string;
    }
  ): Promise<void> {
    if (data.description !== undefined) {
      await this.page
        .getByPlaceholder("Description")
        .nth(index)
        .fill(data.description);
    }
    if (data.qty !== undefined) {
      // Qty input — numeric
      await this.page
        .locator("input[type='number']")
        .nth(index * 3)
        .fill(data.qty);
    }
    if (data.unitPrice !== undefined) {
      await this.page
        .locator("input[type='number']")
        .nth(index * 3 + 1)
        .fill(data.unitPrice);
    }
  }

  async saveAsDraft(): Promise<void> {
    await this.saveDraftButton.click();
    await this.page.waitForLoadState("networkidle");
  }

  async saveInvoice(): Promise<void> {
    await this.saveInvoiceButton.click();
    await this.page.waitForLoadState("networkidle");
  }

  async getGrossTotal(): Promise<string> {
    const text = await this.page
      .locator("text=/Total|Yhteensä/")
      .last()
      .innerText()
      .catch(() => "");
    return text;
  }
}
