/**
 * kitsasMigraatio — SQLite .kitsas-tiedoston tuonti PostgreSQL-kirjanpitoon
 *
 * Lukee kaikki 18 taulua SQLitestä, lataa liitteet S3:een ja
 * kirjoittaa kaiken PostgreSQL-transaktioissa säilyttäen alkuperäiset ID:t.
 */
import Database from "better-sqlite3";
import { createHash } from "node:crypto";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { db } from "../db/client.js";
import { tosite } from "../db/schema.js";
import { sql } from "drizzle-orm";
import type { FastifyBaseLogger } from "fastify";

// ---------------------------------------------------------------------------
// S3-asiakas (sama konfiguraatio kuin liitteet.ts)
// ---------------------------------------------------------------------------
const s3 = new S3Client({
  region: process.env["S3_REGION"] ?? "auto",
  endpoint: process.env["S3_ENDPOINT"] ?? "http://localhost:9000",
  credentials: {
    accessKeyId: process.env["S3_ACCESS_KEY"] ?? "minioadmin",
    secretAccessKey: process.env["S3_SECRET_KEY"] ?? "minioadmin",
  },
  forcePathStyle: true,
});
const BUCKET = process.env["S3_BUCKET"] ?? "kitsas-liitteet";

// ---------------------------------------------------------------------------
// Julkiset tyypit
// ---------------------------------------------------------------------------
export interface MigraatioTilasto {
  asetus: number;
  tilikausi: number;
  tili: number;
  otsikko: number;
  kohdennus: number;
  budjetti: number;
  ryhma: number;
  kumppani: number;
  kumppaniIban: number;
  kumppaniRyhmassa: number;
  tosite: number;
  tositeloki: number;
  vienti: number;
  merkkaus: number;
  liite: number;
  tuote: number;
  rivi: number;
  vakioviite: number;
  alvIlmoitus: number;
  liiteVirhe: number;
}

export class MigraatioVirhe extends Error {
  constructor(
    message: string,
    public readonly statusKoodi: 409 | 422
  ) {
    super(message);
    this.name = "MigraatioVirhe";
  }
}

// ---------------------------------------------------------------------------
// Apufunktiot arvojen muuntamiseen
// ---------------------------------------------------------------------------
type SqliteRow = Record<string, unknown>;

function muunnaPvm(v: unknown): string | null {
  if (v == null) return null;
  if (typeof v === "string") {
    const s = v.trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    return null;
  }
  if (typeof v === "number") {
    const ts = v < 1e10 ? v * 1000 : v;
    return new Date(ts).toISOString().slice(0, 10);
  }
  return null;
}

function muunnaAika(v: unknown): string | null {
  if (v == null) return null;
  if (typeof v === "string") {
    const s = v.trim();
    return s || null;
  }
  if (typeof v === "number") {
    const ts = v < 1e10 ? v * 1000 : v;
    return new Date(ts).toISOString();
  }
  return null;
}

function toSentit(v: unknown): bigint | null {
  if (v == null) return null;
  if (typeof v === "bigint") return v;
  if (typeof v === "number") return BigInt(v);
  if (typeof v === "string" && v.trim() !== "") {
    try {
      return BigInt(v.trim());
    } catch {
      return null;
    }
  }
  return null;
}

function toNumeric(v: unknown): string | null {
  if (v == null) return null;
  if (typeof v === "number") return v.toFixed(2);
  if (typeof v === "string") return v;
  return null;
}

function str(v: unknown): string | null {
  if (v == null) return null;
  return String(v);
}

function int(v: unknown): number | null {
  if (v == null) return null;
  if (typeof v === "number") return Math.round(v);
  if (typeof v === "string") {
    const n = parseInt(v, 10);
    return isNaN(n) ? null : n;
  }
  return null;
}

function num(v: unknown): number | null {
  if (v == null) return null;
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    const n = parseFloat(v);
    return isNaN(n) ? null : n;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Topologinen järjestys Kohdennus-riveille (vanhempi ennen lasta)
// ---------------------------------------------------------------------------
function sorteeraaKohdennukset(rows: SqliteRow[]): SqliteRow[] {
  const map = new Map<number, SqliteRow>(
    rows.map((r) => [r["id"] as number, r])
  );
  const visited = new Set<number>();
  const result: SqliteRow[] = [];

  function visit(id: number) {
    if (visited.has(id)) return;
    visited.add(id);
    const row = map.get(id);
    if (!row) return;
    const kuuluu = row["kuuluu"];
    if (kuuluu != null) visit(kuuluu as number);
    result.push(row);
  }

  // id=0 (Yleinen) aina ensimmäisenä
  const row0 = map.get(0);
  if (row0) {
    visited.add(0);
    result.push(row0);
  }

  for (const [id] of map) {
    visit(id);
  }

  return result;
}

// ---------------------------------------------------------------------------
// S3-lataus liitteille
// ---------------------------------------------------------------------------
async function lataaLiitteetS3(
  liitteet: SqliteRow[],
  bookId: string,
  logger: FastifyBaseLogger
): Promise<Map<number, string | null>> {
  const storageKeyMap = new Map<number, string | null>();

  for (const r of liitteet) {
    const id = r["id"] as number;
    const tositeId = r["tosite"] as number;
    const nimi = (r["nimi"] as string | null) ?? "liite";
    const tyyppi =
      (r["tyyppi"] as string | null) ?? "application/octet-stream";
    const dataVal = r["data"];

    if (!dataVal) {
      storageKeyMap.set(id, null);
      continue;
    }

    let buffer: Buffer;
    if (Buffer.isBuffer(dataVal)) {
      buffer = dataVal;
    } else if (dataVal instanceof Uint8Array) {
      buffer = Buffer.from(dataVal);
    } else {
      logger.warn(`Liite ${id}: data ei ole Buffer, ohitetaan S3-lähetys`);
      storageKeyMap.set(id, null);
      continue;
    }

    const sha = createHash("sha256").update(buffer).digest("hex");
    const storageKey = `${bookId}/${tositeId}/${sha}-${nimi}`;

    try {
      await s3.send(
        new PutObjectCommand({
          Bucket: BUCKET,
          Key: storageKey,
          Body: buffer,
          ContentType: tyyppi,
        })
      );
      storageKeyMap.set(id, storageKey);
    } catch (err) {
      logger.warn(
        `Liite ${id}: S3-lähetys epäonnistui (${String(err)}), ohitetaan`
      );
      storageKeyMap.set(id, null);
    }
  }

  return storageKeyMap;
}

// ---------------------------------------------------------------------------
// Pääfunktio
// ---------------------------------------------------------------------------
export async function suoritaMigraatio(
  sqliteBuffer: Buffer,
  bookId: string,
  logger: FastifyBaseLogger
): Promise<MigraatioTilasto> {
  // 3.1: Avaa SQLite-tietokanta muistissa (luku)
  const sqliteDb = new Database(sqliteBuffer, { readonly: true });

  // 3.2: Preflight — tarkista että tärkeimmät taulut löytyvät
  const vaaditutTaulukot = ["Tosite", "Vienti", "Tili", "Tilikausi"];
  for (const taulu of vaaditutTaulukot) {
    const row = sqliteDb
      .prepare(
        `SELECT name FROM sqlite_master WHERE type='table' AND name=?`
      )
      .get(taulu);
    if (!row) {
      sqliteDb.close();
      throw new MigraatioVirhe(
        `Virheellinen .kitsas-tiedosto: taulukko ${taulu} puuttuu`,
        422
      );
    }
  }

  // 3.3: Tyhjä kirjanpito -varmistus (PostgreSQL, multiTenant on asettanut search_path)
  const [lkm] = await db
    .select({ c: sql<number>`COUNT(*)::int` })
    .from(tosite);
  if ((lkm?.c ?? 0) > 0) {
    sqliteDb.close();
    throw new MigraatioVirhe(
      "Kirjanpidossa on jo tositteita. Tuonti on sallittu vain tyhjään kirjanpitoon.",
      409
    );
  }

  // 3.4: Lue kaikki SQLite-data muistiin
  const all = (q: string): SqliteRow[] => {
    try {
      return sqliteDb.prepare(q).all() as SqliteRow[];
    } catch {
      return [];
    }
  };

  const data = {
    asetus: all('SELECT * FROM "Asetus"'),
    tilikausi: all('SELECT * FROM "Tilikausi"'),
    tili: all('SELECT * FROM "Tili"'),
    otsikko: all('SELECT * FROM "Otsikko"'),
    kohdennus: all('SELECT * FROM "Kohdennus"'),
    budjetti: all('SELECT * FROM "Budjetti"'),
    ryhma: all('SELECT * FROM "Ryhma"'),
    kumppani: all('SELECT * FROM "Kumppani"'),
    kumppaniIban: all('SELECT * FROM "KumppaniIban"'),
    kumppaniRyhmassa: all('SELECT * FROM "KumppaniRyhmassa"'),
    tositteet: all('SELECT * FROM "Tosite"'),
    tositeloki: all('SELECT * FROM "Tositeloki"'),
    vienti: all('SELECT * FROM "Vienti"'),
    merkkaus: all('SELECT * FROM "Merkkaus"'),
    liite: all('SELECT * FROM "Liite"'),
    tuote: all('SELECT * FROM "Tuote"'),
    rivi: all('SELECT * FROM "Rivi"'),
    vakioviite: all('SELECT * FROM "Vakioviite"'),
    alvIlmoitus: all('SELECT * FROM "AlvIlmoitus"'),
  };

  sqliteDb.close();

  logger.info(
    `Kitsas-migraatio: luettu ${data.tositteet.length} tositetta, ${data.vienti.length} vientiä, ${data.liite.length} liitettä`
  );

  // 3.5: Lataa liitteet S3:een ENNEN transaktiota (ei voida rollbackata)
  const storageKeyMap = await lataaLiitteetS3(data.liite, bookId, logger);
  const liiteVirhe = [...storageKeyMap.values()].filter((v) => v === null)
    .length;

  // 3.6–3.8: PostgreSQL-transaktio
  const schemaNimi = `book_${bookId.replace(/-/g, "_")}`;

  await db.transaction(async (tx) => {
    // Aseta search_path tälle transaktiolle (pooli voi antaa eri yhteyden)
    await tx.execute(
      sql`SET LOCAL search_path = ${sql.raw(schemaNimi)}, public`
    );

    // --- Asetus (ei identity) ---
    for (const r of data.asetus) {
      await tx.execute(
        sql`INSERT INTO "Asetus" (avain, arvo, muokattu)
            VALUES (${str(r["avain"])}, ${str(r["arvo"])}, ${muunnaAika(r["muokattu"])})
            ON CONFLICT (avain) DO NOTHING`
      );
    }

    // --- Tilikausi (ei identity) ---
    for (const r of data.tilikausi) {
      await tx.execute(
        sql`INSERT INTO "Tilikausi" (alkaa, loppuu, json)
            VALUES (${muunnaPvm(r["alkaa"])}, ${muunnaPvm(r["loppuu"])}, ${str(r["json"])})
            ON CONFLICT (alkaa) DO NOTHING`
      );
    }

    // --- Tili (ei identity, PK = numero) ---
    for (const r of data.tili) {
      await tx.execute(
        sql`INSERT INTO "Tili" (numero, tyyppi, iban, json, muokattu)
            VALUES (${int(r["numero"])}, ${str(r["tyyppi"])}, ${str(r["iban"])}, ${str(r["json"])}, ${muunnaAika(r["muokattu"])})
            ON CONFLICT (numero) DO NOTHING`
      );
    }

    // --- Otsikko (ei identity, composite PK) ---
    for (const r of data.otsikko) {
      await tx.execute(
        sql`INSERT INTO "Otsikko" (numero, taso, json, muokattu)
            VALUES (${int(r["numero"])}, ${int(r["taso"])}, ${str(r["json"])}, ${muunnaAika(r["muokattu"])})
            ON CONFLICT (numero, taso) DO NOTHING`
      );
    }

    // --- Kohdennus (identity, topologinen järjestys, id=0 ensin) ---
    const sortedKohdennukset = sorteeraaKohdennukset(data.kohdennus);
    for (const r of sortedKohdennukset) {
      await tx.execute(
        sql`INSERT INTO "Kohdennus" (id, tyyppi, kuuluu, json)
            OVERRIDING SYSTEM VALUE
            VALUES (${int(r["id"])}, ${int(r["tyyppi"]) ?? 0}, ${int(r["kuuluu"])}, ${str(r["json"])})
            ON CONFLICT (id) DO NOTHING`
      );
    }

    // --- Ryhma (identity) ---
    for (const r of data.ryhma) {
      await tx.execute(
        sql`INSERT INTO "Ryhma" (id, nimi, json)
            OVERRIDING SYSTEM VALUE
            VALUES (${int(r["id"])}, ${str(r["nimi"])}, ${str(r["json"])})
            ON CONFLICT (id) DO NOTHING`
      );
    }

    // --- Kumppani (identity) ---
    for (const r of data.kumppani) {
      await tx.execute(
        sql`INSERT INTO "Kumppani" (id, nimi, alvtunnus, json)
            OVERRIDING SYSTEM VALUE
            VALUES (${int(r["id"])}, ${str(r["nimi"])}, ${str(r["alvtunnus"])}, ${str(r["json"])})
            ON CONFLICT (id) DO NOTHING`
      );
    }

    // --- KumppaniIban (ei identity, PK = iban) ---
    for (const r of data.kumppaniIban) {
      await tx.execute(
        sql`INSERT INTO "KumppaniIban" (iban, kumppani)
            VALUES (${str(r["iban"])}, ${int(r["kumppani"])})
            ON CONFLICT (iban) DO NOTHING`
      );
    }

    // --- KumppaniRyhmassa (ei identity, composite PK) ---
    for (const r of data.kumppaniRyhmassa) {
      await tx.execute(
        sql`INSERT INTO "KumppaniRyhmassa" (kumppani, ryhma)
            VALUES (${int(r["kumppani"])}, ${int(r["ryhma"])})
            ON CONFLICT (kumppani, ryhma) DO NOTHING`
      );
    }

    // --- Budjetti (ei identity, composite PK) ---
    for (const r of data.budjetti) {
      await tx.execute(
        sql`INSERT INTO "Budjetti" (tilikausi, kohdennus, tili, sentti)
            VALUES (${muunnaPvm(r["tilikausi"])}, ${int(r["kohdennus"])}, ${int(r["tili"])}, ${toSentit(r["sentti"])})
            ON CONFLICT (tilikausi, kohdennus, tili) DO NOTHING`
      );
    }

    // --- Tuote (identity) ---
    for (const r of data.tuote) {
      await tx.execute(
        sql`INSERT INTO "Tuote" (id, nimike, json)
            OVERRIDING SYSTEM VALUE
            VALUES (${int(r["id"])}, ${str(r["nimike"])}, ${str(r["json"])})
            ON CONFLICT (id) DO NOTHING`
      );
    }

    // --- Tosite (identity) ---
    for (const r of data.tositteet) {
      await tx.execute(
        sql`INSERT INTO "Tosite" (id, pvm, tyyppi, tila, tunniste, sarja, otsikko, kumppani, laskupvm, erapvm, viite, json)
            OVERRIDING SYSTEM VALUE
            VALUES (
              ${int(r["id"])},
              ${muunnaPvm(r["pvm"])},
              ${int(r["tyyppi"])},
              ${int(r["tila"]) ?? 100},
              ${int(r["tunniste"])},
              ${str(r["sarja"])},
              ${str(r["otsikko"])},
              ${int(r["kumppani"])},
              ${muunnaPvm(r["laskupvm"])},
              ${muunnaPvm(r["erapvm"])},
              ${str(r["viite"])},
              ${str(r["json"])}
            )
            ON CONFLICT (id) DO NOTHING`
      );
    }

    // --- Tositeloki (identity) ---
    for (const r of data.tositeloki) {
      await tx.execute(
        sql`INSERT INTO "Tositeloki" (id, tosite, aika, data, userid, tila)
            OVERRIDING SYSTEM VALUE
            VALUES (
              ${int(r["id"])},
              ${int(r["tosite"])},
              ${muunnaAika(r["aika"])},
              ${str(r["data"])},
              ${int(r["userid"])},
              ${int(r["tila"])}
            )
            ON CONFLICT (id) DO NOTHING`
      );
    }

    // --- Vienti (identity) — tarkista debet/kredit XOR-rajoitus ---
    for (const r of data.vienti) {
      let debetsnt = toSentit(r["debetsnt"]);
      let kreditsnt = toSentit(r["kreditsnt"]);

      // Pakota XOR: jos molemmat nollasta poikkeavia, nollaa kredit
      if (
        debetsnt !== null &&
        debetsnt !== 0n &&
        kreditsnt !== null &&
        kreditsnt !== 0n
      ) {
        logger.warn(
          `Vienti id=${String(r["id"])}: molemmat debet=${String(debetsnt)} ja kredit=${String(kreditsnt)} asetettu — nollataan kredit`
        );
        kreditsnt = 0n;
      }

      await tx.execute(
        sql`INSERT INTO "Vienti" (
              id, rivi, tosite, tyyppi, pvm, tili, kohdennus, selite,
              debetsnt, kreditsnt, eraid, alvprosentti, alvkoodi, kumppani,
              jaksoalkaa, jaksoloppuu, arkistotunnus, json
            )
            OVERRIDING SYSTEM VALUE
            VALUES (
              ${int(r["id"])},
              ${int(r["rivi"]) ?? 1},
              ${int(r["tosite"])},
              ${int(r["tyyppi"]) ?? 0},
              ${muunnaPvm(r["pvm"])},
              ${int(r["tili"])},
              ${int(r["kohdennus"]) ?? 0},
              ${str(r["selite"])},
              ${debetsnt},
              ${kreditsnt},
              ${int(r["eraid"])},
              ${toNumeric(r["alvprosentti"])},
              ${int(r["alvkoodi"])},
              ${int(r["kumppani"])},
              ${muunnaPvm(r["jaksoalkaa"])},
              ${muunnaPvm(r["jaksoloppuu"])},
              ${str(r["arkistotunnus"])},
              ${str(r["json"])}
            )
            ON CONFLICT (id) DO NOTHING`
      );
    }

    // --- Merkkaus (ei identity, composite PK) ---
    for (const r of data.merkkaus) {
      await tx.execute(
        sql`INSERT INTO "Merkkaus" (vienti, kohdennus)
            VALUES (${int(r["vienti"])}, ${int(r["kohdennus"])})
            ON CONFLICT (vienti, kohdennus) DO NOTHING`
      );
    }

    // --- Liite (identity) — käytä S3:sta saatua storage_key-arvoa ---
    for (const r of data.liite) {
      const id = r["id"] as number;
      const storageKey = storageKeyMap.get(id) ?? null;

      await tx.execute(
        sql`INSERT INTO "Liite" (id, tosite, nimi, roolinimi, tyyppi, sha, storage_key, luotu, json)
            OVERRIDING SYSTEM VALUE
            VALUES (
              ${int(r["id"])},
              ${int(r["tosite"])},
              ${str(r["nimi"])},
              ${str(r["roolinimi"])},
              ${str(r["tyyppi"])},
              ${str(r["sha"])},
              ${storageKey},
              ${muunnaAika(r["luotu"])},
              ${str(r["json"])}
            )
            ON CONFLICT DO NOTHING`
      );
    }

    // --- Rivi (ei identity, composite PK) ---
    for (const r of data.rivi) {
      await tx.execute(
        sql`INSERT INTO "Rivi" (tosite, rivi, tuote, myyntikpl, ostokpl, ahinta, json)
            VALUES (
              ${int(r["tosite"])},
              ${int(r["rivi"])},
              ${int(r["tuote"])},
              ${num(r["myyntikpl"])},
              ${num(r["ostokpl"])},
              ${num(r["ahinta"]) ?? 0},
              ${str(r["json"])}
            )
            ON CONFLICT (tosite, rivi) DO NOTHING`
      );
    }

    // --- Vakioviite (ei identity, PK = viite) ---
    for (const r of data.vakioviite) {
      await tx.execute(
        sql`INSERT INTO "Vakioviite" (viite, tili, kohdennus, otsikko, alkaen, paattyen, json)
            VALUES (
              ${int(r["viite"])},
              ${int(r["tili"])},
              ${int(r["kohdennus"])},
              ${str(r["otsikko"])},
              ${muunnaPvm(r["alkaen"])},
              ${muunnaPvm(r["paattyen"])},
              ${str(r["json"])}
            )
            ON CONFLICT (viite) DO NOTHING`
      );
    }

    // --- AlvIlmoitus (identity) ---
    for (const r of data.alvIlmoitus) {
      await tx.execute(
        sql`INSERT INTO "AlvIlmoitus" (id, alkupvm, loppupvm, json, luotu)
            OVERRIDING SYSTEM VALUE
            VALUES (
              ${int(r["id"])},
              ${muunnaPvm(r["alkupvm"])},
              ${muunnaPvm(r["loppupvm"])},
              ${str(r["json"])},
              ${muunnaAika(r["luotu"])}
            )
            ON CONFLICT (id) DO NOTHING`
      );
    }

    // 3.8: Resetoi identity-sekvenssit niin että seuraava INSERT saa oikean ID:n
    const identityTaulut = [
      "Kohdennus",
      "Ryhma",
      "Kumppani",
      "Tuote",
      "Tosite",
      "Tositeloki",
      "Vienti",
      "Liite",
      "AlvIlmoitus",
    ] as const;

    for (const taulu of identityTaulut) {
      const rows = await tx.execute(
        sql.raw(
          `SELECT COALESCE(MAX(id), 0) + 1 AS seuraava FROM "${taulu}"`
        )
      );
      const seuraava = Number(
        (rows[0] as Record<string, unknown>)?.["seuraava"] ?? 1
      );
      await tx.execute(
        sql.raw(
          `ALTER TABLE "${taulu}" ALTER COLUMN id RESTART WITH ${seuraava}`
        )
      );
    }
  });

  logger.info(`Kitsas-migraatio valmis: ${data.tositteet.length} tositetta tuotu`);

  // 3.9: Palauta tilasto
  return {
    asetus: data.asetus.length,
    tilikausi: data.tilikausi.length,
    tili: data.tili.length,
    otsikko: data.otsikko.length,
    kohdennus: data.kohdennus.length,
    budjetti: data.budjetti.length,
    ryhma: data.ryhma.length,
    kumppani: data.kumppani.length,
    kumppaniIban: data.kumppaniIban.length,
    kumppaniRyhmassa: data.kumppaniRyhmassa.length,
    tosite: data.tositteet.length,
    tositeloki: data.tositeloki.length,
    vienti: data.vienti.length,
    merkkaus: data.merkkaus.length,
    liite: data.liite.length,
    tuote: data.tuote.length,
    rivi: data.rivi.length,
    vakioviite: data.vakioviite.length,
    alvIlmoitus: data.alvIlmoitus.length,
    liiteVirhe,
  };
}
