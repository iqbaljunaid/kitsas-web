/**
 * kirjanpitoAlustus — luo uusi tyhjä kirjanpito-skeema PostgreSQL:ään
 *
 * Vaiheet:
 *  1. Luo skeema book_{uuid}
 *  2. Ajaa Drizzle-migraatio-SQL (ohittaa REFERENCES "public".xxx -rajoitteet)
 *  3. Siemen Kohdennus id=0, Tilikausi, Tili + Otsikko tilikartan mukaan
 *  4. Siemen Asetus tilikartta-asetukset.json:sta
 *  5. Lisää public.kirjanpito ja public.kirjanpito_rooli -rivit
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { randomUUID } from "node:crypto";
import { db } from "../db/client.js";
import { sql } from "drizzle-orm";
import { Oikeus } from "@kitsas/domain";

const require = createRequire(import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));

// Lue migraatio-SQL kertaalleen moduulin latausvaiheessa
const MIGRAATIO_SQL = readFileSync(
  join(__dirname, "../db/migrations/0000_outstanding_the_hood.sql"),
  "utf-8"
);

// Pilko lausumiin ja jätä pois ALTER TABLE ... REFERENCES "public".-rajoitteet
// (Drizzle generoi ne single-schema-ympäristöön — eivät toimi multi-tenantissa)
const MIGRAATIO_LAUSEET = MIGRAATIO_SQL
  .split("\n--> statement-breakpoint\n")
  .map((s) => s.trim())
  .filter((s) => s.length > 0 && !s.startsWith("ALTER TABLE"));

export type KirjanpitoTyyppi = "yritys" | "yhdistys" | "asoy" | "yksityistalous";

interface TilitRivi {
  numero: number;
  tyyppi: string;
  nimi: Record<string, string>;
}

interface AsetuksetJson {
  [avain: string]: unknown;
}

function tasoFromTyyppi(tyyppi: string): number {
  switch (tyyppi) {
    case "H1": return 1;
    case "H2": return 2;
    case "H3": return 3;
    case "H4": return 4;
    default: return 1;
  }
}

/**
 * Luo täysin uusi kirjanpito: PostgreSQL-skeema + taulut + tilikartta + tilikausi.
 * Palauttaa luodun bookId:n (UUID).
 */
export async function luoKirjanpito(
  nimi: string,
  tyyppi: KirjanpitoTyyppi,
  alkaa: string,
  loppuu: string,
  luojaKayttajaId: number
): Promise<string> {
  const bookId = randomUUID();
  // UUID: 8-4-4-4-12 hex chars — schemaNimi sisältää vain [0-9a-f_], turvallinen sql.raw:ssa
  const schemaNimi = `book_${bookId.replace(/-/g, "_")}`;

  const tilit = require(`@kitsas/tilikartat/${tyyppi}/tilit`) as TilitRivi[];
  const asetuksetJson = require(`@kitsas/tilikartat/${tyyppi}/asetukset`) as AsetuksetJson;

  // Kaikki DDL + seed yhteen transaktioon (DDL on transaktionaalinen PostgreSQL:ssä)
  await db.transaction(async (tx) => {
    // 1. Luo skeema
    await tx.execute(sql.raw(`CREATE SCHEMA "${schemaNimi}"`));

    // 2. Aseta search_path tälle transaktiolle
    await tx.execute(sql.raw(`SET LOCAL search_path = "${schemaNimi}", public`));

    // 3. Luo taulut migraatio-SQL:sta (ALTER TABLE -lauseet ohitettu)
    for (const lauseke of MIGRAATIO_LAUSEET) {
      await tx.execute(sql.raw(lauseke));
    }

    // 4. Kohdennus id=0 (Yleinen) — vaatii OVERRIDING SYSTEM VALUE (IDENTITY-sarake)
    await tx.execute(sql`
      INSERT INTO "Kohdennus" (id, tyyppi, json)
      OVERRIDING SYSTEM VALUE
      VALUES (0, 0, '{"nimi":{"fi":"Yleinen","sv":"Allmän","en":"General"}}')
    `);

    // 5. Tilikausi
    await tx.execute(sql`
      INSERT INTO "Tilikausi" (alkaa, loppuu)
      VALUES (${alkaa}, ${loppuu})
    `);

    // 6. Tilikartta: Tili ja Otsikko
    for (const rivi of tilit) {
      const nimiJson = JSON.stringify({ nimi: rivi.nimi });
      if (rivi.tyyppi.startsWith("H")) {
        const taso = tasoFromTyyppi(rivi.tyyppi);
        await tx.execute(sql`
          INSERT INTO "Otsikko" (numero, taso, json)
          VALUES (${rivi.numero}, ${taso}, ${nimiJson})
          ON CONFLICT (numero, taso) DO NOTHING
        `);
      } else {
        await tx.execute(sql`
          INSERT INTO "Tili" (numero, tyyppi, json)
          VALUES (${rivi.numero}, ${rivi.tyyppi}, ${nimiJson})
          ON CONFLICT (numero) DO NOTHING
        `);
      }
    }

    // 7. Asetukset tilikartta-asetukset.json:sta
    for (const [avain, arvo] of Object.entries(asetuksetJson)) {
      // Ohita maksutavat+ / maksutavat- (eivät mahdu yksinkertaiseen arvo-kenttään)
      if (avain.includes("+") || avain.includes("-")) continue;
      const arvoStr = typeof arvo === "string" ? arvo : JSON.stringify(arvo);
      await tx.execute(sql`
        INSERT INTO "Asetus" (avain, arvo)
        VALUES (${avain}, ${arvoStr})
        ON CONFLICT (avain) DO NOTHING
      `);
    }

    // 8. Rekisteröi kirjanpito public-skeemaan
    await tx.execute(sql`
      INSERT INTO public.kirjanpito (id, nimi, tyyppi)
      VALUES (${bookId}, ${nimi}, ${tyyppi})
    `);

    // 9. Myönnä luojalle täydet KIRJANPITAJA-oikeudet
    await tx.execute(sql`
      INSERT INTO public.kirjanpito_rooli (kirjanpito, kayttaja, oikeudet)
      VALUES (${bookId}, ${luojaKayttajaId}, ${Oikeus.KIRJANPITAJA.toString()})
    `);
  });

  return bookId;
}

/**
 * Luo tyhjä skeema + taulut ilman tilikarttasiementä.
 * Käytetään .kitsas-tuonnin yhteydessä: kaikki data tulee SQLite-tiedostosta.
 */
export async function luoSkeemaDDL(
  bookId: string,
  nimi: string,
  tyyppi: KirjanpitoTyyppi,
  luojaKayttajaId: number
): Promise<void> {
  const schemaNimi = `book_${bookId.replace(/-/g, "_")}`;

  await db.transaction(async (tx) => {
    // 1. Luo skeema
    await tx.execute(sql.raw(`CREATE SCHEMA "${schemaNimi}"`));

    // 2. Aseta search_path tälle transaktiolle
    await tx.execute(sql.raw(`SET LOCAL search_path = "${schemaNimi}", public`));

    // 3. Luo taulut migraatio-SQL:sta (ALTER TABLE -lauseet ohitettu)
    for (const lauseke of MIGRAATIO_LAUSEET) {
      await tx.execute(sql.raw(lauseke));
    }

    // 4. Rekisteröi kirjanpito public-skeemaan
    await tx.execute(sql`
      INSERT INTO public.kirjanpito (id, nimi, tyyppi)
      VALUES (${bookId}, ${nimi}, ${tyyppi})
    `);

    // 5. Myönnä luojalle täydet KIRJANPITAJA-oikeudet
    await tx.execute(sql`
      INSERT INTO public.kirjanpito_rooli (kirjanpito, kayttaja, oikeudet)
      VALUES (${bookId}, ${luojaKayttajaId}, ${Oikeus.KIRJANPITAJA.toString()})
    `);
  });
}

/**
 * Poistaa kirjanpidon ja sen skeeman kokonaan.
 * Huom: S3-liitteet jäävät orphaneiksi — poista ne erikseen tarvittaessa.
 */
export async function poistaKirjanpito(bookId: string): Promise<void> {
  // bookId on UUID — schemaNimi sisältää vain turvallisia merkkejä
  const schemaNimi = `book_${bookId.replace(/-/g, "_")}`;

  await db.transaction(async (tx) => {
    await tx.execute(sql`DELETE FROM public.kirjanpito_rooli WHERE kirjanpito = ${bookId}`);
    await tx.execute(sql`DELETE FROM public.kirjanpito WHERE id = ${bookId}`);
    await tx.execute(sql.raw(`DROP SCHEMA IF EXISTS "${schemaNimi}" CASCADE`));
  });
}
