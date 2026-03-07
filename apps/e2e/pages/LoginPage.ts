/**
 * LoginPage — page object for /kirjaudu
 */
import type { Page, Locator } from "@playwright/test";

export class LoginPage {
  readonly page: Page;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly submitButton: Locator;
  readonly errorMessage: Locator;
  readonly heading: Locator;

  constructor(page: Page) {
    this.page = page;
    this.emailInput = page.getByLabel("Email address");
    this.passwordInput = page.getByLabel("Password");
    this.submitButton = page.getByRole("button", { name: /Sign in/i });
    this.errorMessage = page.locator(".bg-red-50 p");
    this.heading = page.getByRole("heading", { name: "Kitsas" });
  }

  async goto(): Promise<void> {
    await this.page.goto("/kirjaudu");
    await this.page.waitForLoadState("networkidle");
  }

  async login(email: string, password: string): Promise<void> {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
  }

  async loginAndWait(email: string, password: string): Promise<void> {
    await this.login(email, password);
    await this.page.waitForURL("/", { timeout: 15_000 });
  }

  async getErrorText(): Promise<string> {
    await this.errorMessage.waitFor({ timeout: 5_000 });
    return this.errorMessage.innerText();
  }
}
