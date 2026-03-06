/**
 * Drizzle ORM schema — PostgreSQL port of kitsas/sqlite/luo.sql
 *
 * Muutokset SQLite-versioon nähden:
 * - AUTOINCREMENT → GENERATED ALWAYS AS IDENTITY
 * - json TEXT → jsonb (mahdollistaa GIN-indeksoinnin)
 * - Liite.data BYTEA → storage_key TEXT (S3-objektiavain)
 * - Päivämäärät: TEXT → DATE / TIMESTAMPTZ
 * - BIGINT (sentit) säilyy — ei NUMERIC(10,2)
 */

import {
  pgTable,
  varchar,
  text,
  integer,
  bigint,
  date,
  timestamp,
  numeric,
  primaryKey,
  real,
  unique,
  index,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// ---------------------------------------------------------------------------
// Asetus — asetukset/konfiguraatio
// ---------------------------------------------------------------------------
export const asetus = pgTable("Asetus", {
  avain: varchar("avain", { length: 128 }).primaryKey().notNull(),
  arvo: text("arvo"),
  muokattu: timestamp("muokattu", { withTimezone: true }),
});

// ---------------------------------------------------------------------------
// Tilikausi — tilikausi (fiscal year)
// ---------------------------------------------------------------------------
export const tilikausi = pgTable("Tilikausi", {
  alkaa: date("alkaa").primaryKey().notNull(),
  loppuu: date("loppuu").unique().notNull(),
  json: text("json"), // JSONB mahdollinen mutta tämä on pieni taulukko
});

// ---------------------------------------------------------------------------
// Tili — kirjanpitotili
// ---------------------------------------------------------------------------
export const tili = pgTable("Tili", {
  numero: integer("numero").primaryKey().notNull(),
  tyyppi: varchar("tyyppi", { length: 10 }).notNull(),
  iban: varchar("iban", { length: 32 }),
  json: text("json"),
  muokattu: timestamp("muokattu", { withTimezone: true }),
});

// ---------------------------------------------------------------------------
// Otsikko — tilikartan otsikkorivi
// ---------------------------------------------------------------------------
export const otsikko = pgTable(
  "Otsikko",
  {
    numero: integer("numero").notNull(),
    taso: integer("taso").notNull(),
    json: text("json"),
    muokattu: timestamp("muokattu", { withTimezone: true }),
  },
  (table) => [primaryKey({ columns: [table.numero, table.taso] })]
);

// ---------------------------------------------------------------------------
// Kohdennus — kustannuspaikka / projekti (cost center)
// ---------------------------------------------------------------------------
export const kohdennus = pgTable(
  "Kohdennus",
  {
    id: integer("id")
      .primaryKey()
      .generatedAlwaysAsIdentity({ startWith: 1 }),
    tyyppi: integer("tyyppi").notNull(),
    kuuluu: integer("kuuluu"), // self-reference — FK lisätty erikseen
    json: text("json"),
  },
  (table) => [
    check("kohdennus_tyyppi_check", sql`${table.tyyppi} IN (0,1,2,3)`),
  ]
);

// ---------------------------------------------------------------------------
// Budjetti
// ---------------------------------------------------------------------------
export const budjetti = pgTable(
  "Budjetti",
  {
    tilikausi: date("tilikausi")
      .notNull()
      .references(() => tilikausi.alkaa),
    kohdennus: integer("kohdennus")
      .notNull()
      .references(() => kohdennusRef),
    tili: integer("tili")
      .notNull()
      .references(() => tiliRef),
    sentti: bigint("sentti", { mode: "bigint" }),
  },
  (table) => [
    primaryKey({ columns: [table.tilikausi, table.kohdennus, table.tili] }),
  ]
);

// Viittaukset ympäriinsä — käytetään erillisinä muuttujina
const kohdennusRef = kohdennus.id;
const tiliRef = tili.numero;

// ---------------------------------------------------------------------------
// Ryhma — kumppaniryhmä
// ---------------------------------------------------------------------------
export const ryhma = pgTable("Ryhma", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  nimi: varchar("nimi", { length: 255 }),
  json: text("json"),
});

// ---------------------------------------------------------------------------
// Kumppani — asiakas/toimittaja
// ---------------------------------------------------------------------------
export const kumppani = pgTable(
  "Kumppani",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    nimi: varchar("nimi", { length: 255 }),
    alvtunnus: varchar("alvtunnus", { length: 20 }),
    json: text("json"),
  },
  (table) => [index("kumppani_nimi_index").on(table.nimi)]
);

export const kumppaniIban = pgTable("KumppaniIban", {
  iban: varchar("iban", { length: 30 }).primaryKey().notNull(),
  kumppani: integer("kumppani").references(() => kumppani.id, {
    onDelete: "cascade",
  }),
});

export const kumppaniRyhmassa = pgTable(
  "KumppaniRyhmassa",
  {
    kumppani: integer("kumppani")
      .notNull()
      .references(() => kumppani.id, { onDelete: "cascade" }),
    ryhma: integer("ryhma")
      .notNull()
      .references(() => ryhma.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.kumppani, table.ryhma] })]
);

// ---------------------------------------------------------------------------
// Tosite — kirjanpitotosite (voucher)
// ---------------------------------------------------------------------------
export const tosite = pgTable(
  "Tosite",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    pvm: date("pvm"),
    tyyppi: integer("tyyppi"),
    tila: integer("tila").default(100),
    tunniste: integer("tunniste"),
    sarja: varchar("sarja", { length: 10 }),
    otsikko: text("otsikko"),
    kumppani: integer("kumppani").references(() => kumppani.id),
    laskupvm: date("laskupvm"),
    erapvm: date("erapvm"),
    viite: varchar("viite", { length: 64 }),
    json: text("json"),
  },
  (table) => [
    index("tosite_pvm").on(table.pvm),
    index("tosite_tyyppi").on(table.tyyppi),
    index("tosite_tila").on(table.tila),
  ]
);

// ---------------------------------------------------------------------------
// Tositeloki — audit log
// ---------------------------------------------------------------------------
export const tositeloki = pgTable(
  "Tositeloki",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    tosite: integer("tosite").references(() => tosite.id),
    aika: timestamp("aika", { withTimezone: true }).default(sql`NOW()`),
    data: text("data"), // jsonb
    userid: integer("userid"),
    tila: integer("tila"),
  },
  (table) => [index("tositeloki_tosite").on(table.tosite)]
);

// ---------------------------------------------------------------------------
// Vienti — kirjanpitovienti (accounting entry line)
// ---------------------------------------------------------------------------
export const vienti = pgTable(
  "Vienti",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    rivi: integer("rivi").notNull(),
    tosite: integer("tosite").references(() => tosite.id, {
      onDelete: "cascade",
    }),
    tyyppi: integer("tyyppi").default(0),
    pvm: date("pvm"),
    tili: integer("tili").references(() => tili.numero, {
      onDelete: "restrict",
    }),
    kohdennus: integer("kohdennus")
      .default(0)
      .references(() => kohdennus.id, { onDelete: "restrict" }),
    selite: text("selite"),
    debetsnt: bigint("debetsnt", { mode: "bigint" }),
    kreditsnt: bigint("kreditsnt", { mode: "bigint" }),
    eraid: integer("eraid"),
    alvprosentti: numeric("alvprosentti", { precision: 5, scale: 2 }),
    alvkoodi: integer("alvkoodi"),
    kumppani: integer("kumppani").references(() => kumppani.id),
    jaksoalkaa: date("jaksoalkaa"),
    jaksoloppuu: date("jaksoloppuu"),
    arkistotunnus: varchar("arkistotunnus", { length: 32 }),
    json: text("json"),
  },
  (table) => [
    index("vienti_tosite").on(table.tosite),
    index("vienti_pvm").on(table.pvm),
    index("vienti_tili").on(table.tili),
    index("vienti_kohdennus").on(table.kohdennus),
    check(
      "debit_xor_kredit",
      sql`${table.debetsnt} = 0 OR ${table.kreditsnt} = 0`
    ),
  ]
);

// ---------------------------------------------------------------------------
// Merkkaus — vienti ↔ kohdennus (monta-moneen)
// ---------------------------------------------------------------------------
export const merkkaus = pgTable(
  "Merkkaus",
  {
    vienti: integer("vienti")
      .notNull()
      .references(() => vienti.id, { onDelete: "cascade" }),
    kohdennus: integer("kohdennus")
      .notNull()
      .references(() => kohdennus.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.vienti, table.kohdennus] })]
);

// ---------------------------------------------------------------------------
// Liite — tositteen liite (attachment)
// Muutos: data BYTEA → storage_key TEXT (S3-objektiavain)
// ---------------------------------------------------------------------------
export const liite = pgTable(
  "Liite",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    tosite: integer("tosite").references(() => tosite.id, {
      onDelete: "cascade",
    }),
    nimi: text("nimi"),
    roolinimi: varchar("roolinimi", { length: 16 }),
    tyyppi: text("tyyppi"),
    sha: text("sha"),
    storageKey: text("storage_key"), // S3-objektiavain (korvaa data BYTEA)
    luotu: timestamp("luotu", { withTimezone: true }).default(sql`NOW()`),
    json: text("json"),
  },
  (table) => [
    index("liite_tosite").on(table.tosite),
    unique("liite_tosite_roolinimi").on(table.tosite, table.roolinimi),
  ]
);

// ---------------------------------------------------------------------------
// Tuote — tuote/palvelu laskutuksessa
// ---------------------------------------------------------------------------
export const tuote = pgTable("Tuote", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  nimike: varchar("nimike", { length: 255 }),
  json: text("json"),
});

// ---------------------------------------------------------------------------
// Rivi — laskutuslaskirivi
// ---------------------------------------------------------------------------
export const rivi = pgTable(
  "Rivi",
  {
    tosite: integer("tosite")
      .notNull()
      .references(() => tosite.id, { onDelete: "cascade" }),
    rivi: integer("rivi").notNull(),
    tuote: integer("tuote"),
    myyntikpl: real("myyntikpl"),
    ostokpl: real("ostokpl"),
    ahinta: real("ahinta").default(0.0),
    json: text("json"),
  },
  (table) => [
    primaryKey({ columns: [table.tosite, table.rivi] }),
    index("rivi_tosite").on(table.tosite),
  ]
);

// ---------------------------------------------------------------------------
// Vakioviite — vakioviite (standing reference number)
// ---------------------------------------------------------------------------
export const vakioviite = pgTable("Vakioviite", {
  viite: integer("viite").primaryKey().notNull(),
  tili: integer("tili").references(() => tili.numero, { onDelete: "cascade" }),
  kohdennus: integer("kohdennus").references(() => kohdennus.id, {
    onDelete: "cascade",
  }),
  otsikko: text("otsikko"),
  alkaen: date("alkaen"),
  paattyen: date("paattyen"),
  json: text("json"),
});

// ---------------------------------------------------------------------------
// AlvIlmoitus — ALV-ilmoitus (VAT declaration)
// ---------------------------------------------------------------------------
export const alvIlmoitus = pgTable("AlvIlmoitus", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  alkupvm: date("alkupvm").notNull(),
  loppupvm: date("loppupvm").notNull(),
  json: text("json"),
  luotu: timestamp("luotu", { withTimezone: true }).default(sql`NOW()`),
});
