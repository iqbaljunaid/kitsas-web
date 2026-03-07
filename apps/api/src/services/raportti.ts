/**
 * Raportti-palvelu — raportit.json DSL -parsinta ja raporttien laskenta.
 *
 * DSL L-kenttä: "from[..to] [S] [*]"
 *   from..to   — tiliväli (numero-etuliitteet)
 *   S          — ilman *: yhteensärivi (summa), *:n kanssa: näytä yksittäiset tilit
 *   *          — listaa tilit erittelyssä
 *   V          — display: negatiivinen (kulut näytetään positiivisina)
 *   M          — tyyli ("bold")
 *   S (numero) — sisennystaso
 */
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

// Tilikartta raportit.json -tyypeille
const raporttikartat: Record<string, Record<string, RaporttiMaaritelma>> = {
  yritys: require("@kitsas/tilikartat/yritys/raportit") as Record<string, RaporttiMaaritelma>,
  yhdistys: require("@kitsas/tilikartat/yhdistys/raportit") as Record<string, RaporttiMaaritelma>,
  asoy: require("@kitsas/tilikartat/asoy/raportit") as Record<string, RaporttiMaaritelma>,
  yksityistalous: require("@kitsas/tilikartat/yksityistalous/raportit") as Record<string, RaporttiMaaritelma>,
};

interface RaporttiMaaritelma {
  nimi: Record<string, string>;
  muoto?: Record<string, string>;
  rivit: DslRivi[];
}

interface DslRivi {
  fi: string;
  sv?: string;
  en?: string;
  L?: string;
  M?: string;
  V?: number;
  S?: number;
}

export interface RaporttiRivi {
  label: string;
  saldo: number;        // sentissä: kredit - debet (positiivinen = tuloja)
  taso: number;         // sisennystaso (0 = pää, 1 = ala, 2 = ala-ala)
  tyyli: "bold" | "normal";
  negatiivinen: boolean; // V-lippu: näytä positiivisena (kulut)
  onValiyhteensa: boolean;
  tilit?: { numero: number; nimi: string; saldo: number }[];
}

export interface RaporttiTulos {
  tyyppi: string;
  nimi: string;
  alkupvm: string;
  loppupvm: string;
  rivit: RaporttiRivi[];
}

interface TiliSaldo {
  tilinro: number;
  nimi: string;
  saldo: number; // sentissä: kredit - debet
}

/** Muuta DSL-etuliite 4-numeron alue-pariksi [min, max] */
function etuliiteAlue(s: string): [number, number] {
  const n = parseInt(s, 10);
  const len = s.length;
  const kerroin = Math.pow(10, 4 - Math.min(len, 4));
  return [Math.floor(n * kerroin), Math.floor((n + 1) * kerroin) - 1];
}

/** Parsii L-kentän DSL-tunnisteen */
function parseLKentta(L: string): {
  fromNum: number;
  toNum: number;
  nakytaErittelyna: boolean;
} {
  const osat = L.trim().split(/\s+/);
  const alue = osat[0]!;
  const liput = new Set(osat.slice(1));

  let fromNum: number, toNum: number;
  if (alue.includes("..")) {
    const erotin = alue.indexOf("..");
    const f = alue.slice(0, erotin);
    const t = alue.slice(erotin + 2);
    [fromNum] = etuliiteAlue(f);
    [, toNum] = etuliiteAlue(t);
  } else {
    [fromNum, toNum] = etuliiteAlue(alue);
  }

  return {
    fromNum,
    toNum,
    nakytaErittelyna: liput.has("*"),
  };
}

/** Suodata tilit välin perusteella */
function suodataVali(
  saldot: TiliSaldo[],
  fromNum: number,
  toNum: number
): TiliSaldo[] {
  return saldot.filter((t) => t.tilinro >= fromNum && t.tilinro <= toNum);
}

/** Laske saldojen summa sentissä */
function summasaldo(rivit: TiliSaldo[]): number {
  return rivit.reduce((s, r) => s + r.saldo, 0);
}

/**
 * Muodosta raportti raportit.json DSL:n ja DB-saldojen perusteella.
 * saldot: tilikohtaiset kredit-debet-summat (positiivinen = enemmän kredittiä)
 */
export function muodostaRaportti(
  kirjanpitoTyyppi: string,
  raporttiTyyppi: string,
  alkupvm: string,
  loppupvm: string,
  kieli: string,
  saldot: TiliSaldo[]
): RaporttiTulos | null {
  const kartta = raporttikartat[kirjanpitoTyyppi] ?? raporttikartat["yritys"]!;
  const maaritelma = kartta[raporttiTyyppi];
  if (!maaritelma) return null;

  const k = (kieli === "sv" || kieli === "fi") ? kieli : "en";
  const nimi =
    maaritelma.nimi[k] ?? maaritelma.nimi["fi"] ?? raporttiTyyppi;

  const rivit: RaporttiRivi[] = [];

  for (const dsl of maaritelma.rivit) {
    if (!dsl.L) continue;

    const { fromNum, toNum, nakytaErittelyna } = parseLKentta(dsl.L);
    const tilit = suodataVali(saldot, fromNum, toNum);
    const saldo = summasaldo(tilit);

    // Ohita nollarivi (jos ei yhtään tiliä eikä arvo)
    if (saldo === 0 && !nakytaErittelyna) {
      // Lisää silti otsikkorivit (M:bold)
      if (dsl.M !== "bold") continue;
    }

    const label =
      (dsl as unknown as Record<string, string | undefined>)[k] ??
      dsl.fi ??
      "";

    const onValiyhteensa = dsl.M === "bold";

    const rivi: RaporttiRivi = {
      label,
      saldo,
      taso: dsl.S ?? 0,
      tyyli: onValiyhteensa ? "bold" : "normal",
      negatiivinen: (dsl.V ?? 0) === 1,
      onValiyhteensa,
    };

    if (nakytaErittelyna && tilit.length > 0) {
      rivi.tilit = tilit
        .filter((t) => t.saldo !== 0)
        .map((t) => ({
          numero: t.tilinro,
          nimi: t.nimi,
          saldo: t.saldo,
        }));
    }

    rivit.push(rivi);
  }

  return { tyyppi: raporttiTyyppi, nimi, alkupvm, loppupvm, rivit };
}

/** Palauta kaikkien raporttityyppien nimet kirjanpitotyypille */
export function raporttiLista(
  kirjanpitoTyyppi: string,
  kieli: string
): { tyyppi: string; nimi: string }[] {
  const kartta = raporttikartat[kirjanpitoTyyppi] ?? raporttikartat["yritys"]!;
  const k = kieli === "sv" || kieli === "fi" ? kieli : "en";
  return Object.entries(kartta).map(([tyyppi, def]) => ({
    tyyppi,
    nimi: def.nimi[k] ?? def.nimi["fi"] ?? tyyppi,
  }));
}
