/**
 * Euro — rahamäärä sentteinä (bigint). Ei koskaan float.
 * Port of kitsas/model/euro.h
 */
export class Euro {
  static readonly Zero = new Euro(0n);

  constructor(private readonly sentit: bigint) {}

  plus(toinen: Euro): Euro {
    return new Euro(this.sentit + toinen.sentit);
  }

  miinus(toinen: Euro): Euro {
    return new Euro(this.sentit - toinen.sentit);
  }

  /** Kertolasku desimaaliluvulla — pyöristetään lähimpään senttiin */
  kertaa(kerroin: number): Euro {
    return new Euro(BigInt(Math.round(Number(this.sentit) * kerroin)));
  }

  negatiivinen(): Euro {
    return new Euro(-this.sentit);
  }

  onkoNolla(): boolean {
    return this.sentit === 0n;
  }

  onkoPositiivinen(): boolean {
    return this.sentit > 0n;
  }

  onkoNegatiivinen(): boolean {
    return this.sentit < 0n;
  }

  /** Palauttaa eurot sentteinä (bigint) — käytetään tietokannassa */
  sentteina(): bigint {
    return this.sentit;
  }

  /** Palauttaa eurot desimaalilukuna — VAIN näyttämistä varten */
  euroina(): number {
    return Number(this.sentit) / 100;
  }

  /** Muotoiltu merkkijono: "1 234,56 €" */
  muotoiltu(kieli: string = "fi"): string {
    return new Intl.NumberFormat(kieli, {
      style: "currency",
      currency: "EUR",
    }).format(this.euroina());
  }

  toString(): string {
    return this.muotoiltu();
  }

  equals(toinen: Euro): boolean {
    return this.sentit === toinen.sentit;
  }

  /** Luo Euro-olio senteistä (bigint tai number) */
  static sentista(sentit: bigint | number): Euro {
    return new Euro(typeof sentit === "bigint" ? sentit : BigInt(sentit));
  }

  /** Luo Euro-olio euroista (desimaaliluku) — pyöristää lähimpään senttiin */
  static euroista(eurot: number): Euro {
    return new Euro(BigInt(Math.round(eurot * 100)));
  }

  /** Luo Euro-olio merkkijonosta "1234.56" tai "1234,56" */
  static merkkijonosta(s: string): Euro {
    const normalized = s.replace(",", ".").replace(/\s/g, "");
    const parsed = parseFloat(normalized);
    if (isNaN(parsed)) return Euro.Zero;
    return Euro.euroista(parsed);
  }
}
