/**
 * KiertoSivu — approval workflow page (/kierto)
 */
import type { Page, Locator } from "@playwright/test";
import { AppPage } from "./AppPage.js";

export class KiertoSivu extends AppPage {
  readonly receivedSection: Locator;
  readonly checkedSection: Locator;
  readonly approvedSection: Locator;
  readonly rejectedSection: Locator;
  readonly rows: Locator;

  constructor(page: Page) {
    super(page);
    this.receivedSection = page
      .getByText(/Received|Saapunut/i)
      .first()
      .locator("..");
    this.checkedSection = page
      .getByText(/Checked|Tarkastettu/i)
      .first()
      .locator("..");
    this.approvedSection = page
      .getByText(/Approved|Hyväksytty/i)
      .first()
      .locator("..");
    this.rejectedSection = page
      .getByText(/Rejected|Hylätty/i)
      .first()
      .locator("..");
    this.rows = page.getByRole("row").filter({
      hasNot: page.getByRole("columnheader"),
    });
  }

  async goto(): Promise<void> {
    await this.page.goto("/kierto");
    await this.page.waitForLoadState("networkidle");
  }

  /** Click the "Check" button on a workflow row */
  async checkVoucher(rowIndex: number): Promise<void> {
    await this.rows
      .nth(rowIndex)
      .getByRole("button", { name: /Check|Tarkasta/i })
      .click();
    await this.page.waitForLoadState("networkidle");
  }

  /** Click the "Approve" button on a workflow row */
  async approveVoucher(rowIndex: number): Promise<void> {
    await this.rows
      .nth(rowIndex)
      .getByRole("button", { name: /Approve|Hyväksy/i })
      .click();
    await this.page.waitForLoadState("networkidle");
  }

  /** Click the "Reject" button on a workflow row */
  async rejectVoucher(rowIndex: number): Promise<void> {
    await this.rows
      .nth(rowIndex)
      .getByRole("button", { name: /Reject|Hylkää/i })
      .click();
    await this.page.waitForLoadState("networkidle");
  }

  async getRowCount(): Promise<number> {
    return this.rows.count();
  }
}
