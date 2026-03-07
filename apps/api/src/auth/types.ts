/** JWT-tokenin sisältö */
export interface JwtPayload {
  /** Käyttäjän ID */
  sub: number;
  /** Käyttäjänimi */
  email: string;
  /** Kirjanpidon ID (book-scoped tokenissa) */
  bookId?: string;
  /** Oikeudet bittimaskina (string koska BigInt ei JSON-turvallinen) */
  oikeudet?: string;
  /** Tokenin tyyppi (esim. "refresh") */
  type?: string;
  /** Onko käyttäjä järjestelmäadministraattori */
  isAdmin?: boolean;
}

export interface KirjanpitoInfo {
  id: string;
  nimi: string;
  tyyppi: "yritys" | "yhdistys" | "asoy" | "yksityistalous";
}
