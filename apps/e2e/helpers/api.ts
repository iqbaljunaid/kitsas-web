/**
 * ApiHelper — direct API calls for test data setup and teardown.
 *
 * Uses the Kitsas REST API (not the browser) for fast, reliable test isolation:
 *  - Create vouchers, invoices, partners, products before tests
 *  - Delete them after tests
 *
 * Authentication:
 *  - POST /auth/token with test credentials → global JWT
 *  - POST /books/:id/access → book-scoped JWT
 *  All subsequent calls use the book-scoped JWT as Bearer token.
 */

const API_URL = process.env["API_URL"] ?? "http://localhost:3001";
const TEST_EMAIL = process.env["TEST_EMAIL"] ?? "test@example.com";
const TEST_PASSWORD = process.env["TEST_PASSWORD"] ?? "password123";
const TEST_BOOK_ID =
  process.env["TEST_BOOK_ID"] ?? "11111111-1111-1111-1111-111111111111";

interface TositeResponse {
  id: number;
}

interface KumppaniResponse {
  id: number;
  nimi: string;
}

interface TuoteResponse {
  id: number;
  nimike: string;
}

interface LaskuResponse {
  id: number;
  tunniste: number;
  viite: string;
}

export class ApiHelper {
  private globalToken = "";
  private bookToken = "";
  private createdTositteet: number[] = [];
  private createdKumppanit: number[] = [];
  private createdTuotteet: number[] = [];
  private createdLaskut: number[] = [];

  /** Authenticate and store tokens */
  async init(): Promise<void> {
    // Global login
    const loginRes = await fetch(`${API_URL}/api/v1/auth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: TEST_EMAIL, salasana: TEST_PASSWORD }),
    });
    if (!loginRes.ok) {
      throw new Error(
        `API login failed: ${loginRes.status} ${await loginRes.text()}`
      );
    }
    const loginData = (await loginRes.json()) as { token: string };
    this.globalToken = loginData.token;

    // Book-scoped token
    const bookRes = await fetch(
      `${API_URL}/api/v1/books/${TEST_BOOK_ID}/access`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.globalToken}`,
        },
        body: "{}",
      }
    );
    if (!bookRes.ok) {
      throw new Error(
        `Book access failed: ${bookRes.status} ${await bookRes.text()}`
      );
    }
    const bookData = (await bookRes.json()) as { token: string };
    this.bookToken = bookData.token;
  }

  private get headers() {
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${this.bookToken}`,
    };
  }

  private bookUrl(path: string) {
    return `${API_URL}/api/v1/books/${TEST_BOOK_ID}${path}`;
  }

  // ── Vouchers ──────────────────────────────────────────────────────────────

  async createTosite(data: {
    pvm?: string;
    tyyppi?: number;
    tila?: number;
    otsikko?: string;
  }): Promise<number> {
    const res = await fetch(this.bookUrl("/tositteet"), {
      method: "POST",
      headers: this.headers,
      body: JSON.stringify({
        pvm: data.pvm ?? new Date().toISOString().slice(0, 10),
        tyyppi: data.tyyppi ?? 1,
        tila: data.tila ?? 50, // LUONNOS
        otsikko: data.otsikko ?? "Test voucher",
        viennit: [],
      }),
    });
    const body = (await res.json()) as TositeResponse;
    this.createdTositteet.push(body.id);
    return body.id;
  }

  async deleteTosite(id: number): Promise<void> {
    await fetch(this.bookUrl(`/tositteet/${id}`), {
      method: "DELETE",
      headers: this.headers,
    });
  }

  // ── Partners ──────────────────────────────────────────────────────────────

  async createKumppani(nimi: string): Promise<number> {
    const res = await fetch(this.bookUrl("/kumppanit"), {
      method: "POST",
      headers: this.headers,
      body: JSON.stringify({ nimi, alvtunnus: "FI12345678" }),
    });
    const body = (await res.json()) as KumppaniResponse;
    this.createdKumppanit.push(body.id);
    return body.id;
  }

  async deleteKumppani(id: number): Promise<void> {
    await fetch(this.bookUrl(`/kumppanit/${id}`), {
      method: "DELETE",
      headers: this.headers,
    });
  }

  // ── Products ──────────────────────────────────────────────────────────────

  async createTuote(nimike: string, hinta = 100): Promise<number> {
    const res = await fetch(this.bookUrl("/tuotteet"), {
      method: "POST",
      headers: this.headers,
      body: JSON.stringify({
        nimike,
        json: JSON.stringify({ hinta, alvprosentti: 25.5, tili: 3000 }),
      }),
    });
    const body = (await res.json()) as TuoteResponse;
    this.createdTuotteet.push(body.id);
    return body.id;
  }

  async deleteTuote(id: number): Promise<void> {
    await fetch(this.bookUrl(`/tuotteet/${id}`), {
      method: "DELETE",
      headers: this.headers,
    });
  }

  // ── Sales invoices ────────────────────────────────────────────────────────

  async createMyyntilasku(kumppaniId?: number): Promise<number> {
    const today = new Date().toISOString().slice(0, 10);
    const due = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    const res = await fetch(this.bookUrl("/myyntilasku"), {
      method: "POST",
      headers: this.headers,
      body: JSON.stringify({
        laskupvm: today,
        erapvm: due,
        otsikko: "E2E Test Invoice",
        kumppani: kumppaniId,
        tila: 80, // VALMISLASKU
        rivit: [
          { selite: "Test service", myyntikpl: 1, ahinta: 200, alvprosentti: 25.5 },
        ],
      }),
    });
    const body = (await res.json()) as LaskuResponse;
    this.createdLaskut.push(body.id);
    return body.id;
  }

  async deleteLasku(id: number): Promise<void> {
    // Soft-delete via PATCH tila=0
    await fetch(this.bookUrl(`/myyntilasku/${id}`), {
      method: "PATCH",
      headers: this.headers,
      body: JSON.stringify({ tila: 0 }),
    });
  }

  // ── Cleanup ───────────────────────────────────────────────────────────────

  /** Called automatically after each test by the fixture */
  async cleanup(): Promise<void> {
    for (const id of this.createdLaskut) {
      await this.deleteLasku(id).catch(() => undefined);
    }
    for (const id of this.createdTositteet) {
      await this.deleteTosite(id).catch(() => undefined);
    }
    for (const id of this.createdTuotteet) {
      await this.deleteTuote(id).catch(() => undefined);
    }
    for (const id of this.createdKumppanit) {
      await this.deleteKumppani(id).catch(() => undefined);
    }
    this.createdTositteet = [];
    this.createdKumppanit = [];
    this.createdTuotteet = [];
    this.createdLaskut = [];
  }

  get bookId() {
    return TEST_BOOK_ID;
  }
}
