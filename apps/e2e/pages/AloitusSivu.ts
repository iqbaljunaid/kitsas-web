/**
 * AloitusSivu — book selection page (/)
 */
import type { Page, Locator } from "@playwright/test";

export class AloitusSivu {
  readonly page: Page;
  readonly bookList: Locator;
  readonly heading: Locator;

  constructor(page: Page) {
    this.page = page;
    this.bookList = page.getByRole("list");
    this.heading = page.getByRole("heading").first();
  }

  async goto(): Promise<void> {
    await this.page.goto("/");
    await this.page.waitForLoadState("networkidle");
  }

  /** Select a book by its visible name */
  async selectBook(name: string): Promise<void> {
    await this.page.getByRole("button", { name }).click();
    await this.page.waitForURL(/\/(kirjaus|selaus)/, { timeout: 15_000 });
  }

  /** Select the first book in the list */
  async selectFirstBook(): Promise<void> {
    const firstBook = this.page
      .getByRole("listitem")
      .first()
      .getByRole("button");
    await firstBook.click();
    await this.page.waitForURL(/\/(kirjaus|selaus)/, { timeout: 15_000 });
  }

  async getBookNames(): Promise<string[]> {
    const items = await this.page.getByRole("listitem").all();
    return Promise.all(items.map((item) => item.innerText()));
  }
}
