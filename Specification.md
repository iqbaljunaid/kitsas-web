# Kitsas Web — System Specification

> **Version**: 1.0 — generated 2026-03-07
> **Branch**: develop
> **Purpose**: Authoritative reference for all system functionality and features.

---

## Table of Contents

1. [Overview](#1-overview)
2. [Repository Structure](#2-repository-structure)
3. [Domain Package (@kitsas/domain)](#3-domain-package-kitsasdomain)
4. [Chart of Accounts Package (@kitsas/tilikartat)](#4-chart-of-accounts-package-kitsastilikartat)
5. [Database Schema](#5-database-schema)
6. [Authentication & Authorization](#6-authentication--authorization)
7. [API Reference (apps/api)](#7-api-reference-appsapi)
8. [Frontend Reference (apps/web)](#8-frontend-reference-appsweb)
9. [Data Flows](#9-data-flows)
10. [Environment & Deployment](#10-environment--deployment)
11. [Key Design Decisions & Conventions](#11-key-design-decisions--conventions)

---

## 1. Overview

### 1.1 System Purpose

Kitsas Web is a Finnish double-entry bookkeeping system — a web port of the Kitsas Qt desktop application. It provides:

- Journal entry creation and browsing
- Sales invoice generation with PDF (Finnish TILISIIRTO payment slip) and FinVoice 3.0 XML export
- Approval workflow (kierto) for received documents
- VAT declaration management with OmaVero field mapping
- Financial reports (balance sheet, P&L, etc.) via a JSON DSL engine
- Fiscal year closing and archive download
- Settings management: chart of accounts, fiscal years, company info
- Partner (customer/supplier) and product catalog management
- Admin interface for user and ledger management
- Import of legacy `.kitsas` SQLite databases

### 1.2 Architecture Summary

The system is a **pnpm + Turborepo monorepo** with four packages:

| Package | Role |
|---|---|
| `packages/domain` | Shared TypeScript types and pure business logic |
| `packages/tilikartat` | Static JSON chart-of-accounts data per organisation type |
| `apps/api` | Fastify 5 REST backend |
| `apps/web` | React 19 single-page application |

### 1.3 Technology Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js >= 22 |
| Backend framework | Fastify 5 |
| ORM | Drizzle ORM with `postgres` driver |
| Database | PostgreSQL 16 |
| Object storage | S3-compatible (MinIO in dev, any S3-compatible in prod) |
| Frontend framework | React 19 |
| Routing | react-router-dom v7 |
| State | Zustand (persisted to localStorage for bookId + email) |
| Data fetching | TanStack Query v5 |
| Styling | Tailwind CSS |
| Icons | lucide-react |
| Tables | @tanstack/react-table |
| Forms | react-hook-form + Zod resolvers |
| PDF generation | pdfkit + bwip-js (Code128 barcode) |
| Build tooling | pnpm + Turborepo |
| Test framework | Vitest |
| TypeScript | strict mode, `exactOptionalPropertyTypes: true` |

### 1.4 Multi-Tenancy Model

Each bookkeeping ledger lives in its own PostgreSQL schema named `book_{uuid_underscored}` (e.g., `book_11111111_1111_1111_1111_111111111111`). The `multiTenant` Fastify plugin sets `SET search_path = book_{uuid}, public` on every book-scoped request via a `preHandler` hook. Global tables (`kayttaja`, `kirjanpito`, `kirjanpito_rooli`) remain in the `public` schema.

Inside `db.transaction()`, the connection must explicitly call `SET LOCAL search_path = schemaNimi, public` because the pool allocates a fresh connection that has not seen the preHandler's `SET`.

### 1.5 Supported Organisation Types

| Code | Description |
|---|---|
| `yritys` | Limited company / business |
| `yhdistys` | Association / non-profit |
| `asoy` | Housing cooperative (asunto-osakeyhtiö) |
| `yksityistalous` | Personal finance |

### 1.6 Supported Languages

The UI supports Finnish (`fi`), Swedish (`sv`), and English (`en`). The default language is `en`. All translation strings live in `apps/web/src/i18n/tulkki.json` with keys for all three languages. The active language is stored in `kieliStore` (persisted to localStorage).

---

## 2. Repository Structure

```
kitsas-web/
├── packages/
│   ├── domain/           @kitsas/domain — shared types and pure logic
│   └── tilikartat/       @kitsas/tilikartat — static chart-of-accounts JSON
├── apps/
│   ├── api/              @kitsas/api — Fastify REST backend
│   └── web/              @kitsas/web — React SPA
├── pnpm-workspace.yaml
├── turbo.json
├── .env.example
├── deploy.sh
└── Specification.md      (this file)
```

### 2.1 Key Scripts

```bash
pnpm install                          # install all dependencies
pnpm dev                              # start API (:3001) + web (:5173)
pnpm --filter @kitsas/api dev         # API only
pnpm --filter @kitsas/web dev         # web only
pnpm build                            # build all packages
pnpm test                             # run all tests
pnpm --filter @kitsas/domain test     # domain unit tests only (no DB required)
pnpm typecheck                        # type-check all packages
pnpm --filter @kitsas/api db:generate # generate Drizzle migration files
pnpm --filter @kitsas/api db:migrate  # apply migrations to DB
```

### 2.2 Directory Layout — apps/api

```
apps/api/src/
├── index.ts              entry point — registers plugins, BigInt patch
├── db/
│   ├── schema.ts         Drizzle table definitions (18 per-book tables)
│   └── client.ts         Drizzle client + connection pool
├── auth/
│   ├── middleware.ts     vaatiKirjautuminen, vaatiAdmin, vaatiKirjanpitoOikeus
│   └── types.ts          JwtPayload, KirjanpitoInfo interfaces
├── plugins/
│   └── multiTenant.ts    SET search_path per request
├── routes/               one file per route group (28 files)
└── services/
    ├── kirjanpitoAlustus.ts   ledger creation / deletion
    ├── raportti.ts            report DSL engine
    ├── viitenumero.ts         Finnish reference number
    ├── pdfLasku.ts            invoice PDF (pdfkit + bwip-js)
    ├── pdfRaportti.ts         report PDF (pdfkit)
    ├── titoParser.ts          TITO / CSV bank statement parser
    └── kitsasMigraatio.ts     .kitsas SQLite → PostgreSQL migration
```

### 2.3 Directory Layout — apps/web

```
apps/web/src/
├── App.tsx               routing + route guards
├── api/                  TanStack Query hooks per domain
├── stores/               Zustand stores (authStore, kieliStore, kirjausStore)
├── i18n/
│   ├── tulkki.json       fi/sv/en translation strings
│   └── useTulkki.ts      useTulkki() hook
└── components/
    ├── shared/           AppShell, AdminShell, KirjautumisLomake, AloitusSivu
    ├── admin/            AdminSivu
    ├── alv/              AlvSivu
    ├── arkisto/          ArkistoSivu
    ├── kierto/           KiertoSivu
    ├── kirjaus/          KirjausSivu, ViennitTaulukko, TositeOtsikko, LiitteetPaneeli
    ├── kumppanit/        KumppaniSivu
    ├── laskutus/         LaskutusSivu, LaskuLomake
    ├── maaritys/         MaaritySivu, KitsasTuontiPaneeli
    ├── raportit/         RaporttiSivu
    ├── selaus/           SelausSivu
    └── tuotteet/         TuotteetSivu
```

---

## 3. Domain Package (@kitsas/domain)

The domain package (`packages/domain`) contains shared TypeScript types and pure logic used by both the API and the web app. It has no runtime dependencies other than `zod`.

### 3.1 Euro — Monetary Arithmetic

**Rule**: money is always represented as `bigint` in cents (sentit). Floating-point arithmetic is never used for monetary values.

```typescript
// Construction
Euro.Zero                         // 0n (static constant)
Euro.sentista(sentit: bigint | number)  // from integer cents
Euro.euroista(eurot: number)      // from decimal euros — rounds to nearest cent
Euro.merkkijonosta(s: string)     // from "1234.56" or "1234,56"

// Arithmetic
euro.plus(toinen: Euro): Euro
euro.miinus(toinen: Euro): Euro
euro.kertaa(kerroin: number): Euro   // rounds to nearest cent
euro.negatiivinen(): Euro

// Predicates
euro.onkoNolla(): boolean
euro.onkoPositiivinen(): boolean
euro.onkoNegatiivinen(): boolean
euro.equals(toinen: Euro): boolean

// Extraction
euro.sentteina(): bigint             // for DB storage
euro.euroina(): number               // for display only
euro.muotoiltu(kieli?: string): string  // "1 234,56 €" via Intl.NumberFormat
```

### 3.2 Oikeus — Permission Bitmask

Each ledger access is controlled by a 25-bit bitmask stored as a TEXT string in `kirjanpito_rooli.oikeudet` and carried in the book-scoped JWT's `oikeudet` field.

| Constant | Binary position | Purpose |
|---|---|---|
| `TOSITE_SELAUS` | bit 0 | Browse accounted vouchers |
| `TOSITE_LUONNOS` | bit 1 | Create/edit draft vouchers |
| `TOSITE_MUOKKAUS` | bit 2 | Edit/delete accounted vouchers |
| `LASKU_SELAUS` | bit 6 | Browse invoices |
| `LASKU_LAATIMINEN` | bit 7 | Create/edit invoices |
| `LASKU_LAHETTAMINEN` | bit 8 | Send invoices |
| `KIERTO_LISAAMINEN` | bit 9 | Add to approval workflow |
| `KIERTO_TARKASTAMINEN` | bit 10 | Check documents in workflow |
| `KIERTO_HYVAKSYMINEN` | bit 11 | Approve documents in workflow |
| `ALV_ILMOITUS` | bit 12 | VAT declarations |
| `BUDJETTI` | bit 13 | Budget management |
| `TILINPAATOS` | bit 14 | Fiscal year closing |
| `TUOTTEET` | bit 16 | Product catalog |
| `RYHMAT` | bit 17 | Partner groups |
| `RAPORTIT` | bit 20 | View reports |
| `LISAOSA_KAYTTO` | bit 21 | Plugin usage |
| `LISAOSA_ASETUKSET` | bit 21–22 | Plugin settings |
| `PERUSASETUKSET` | bit 23 | Basic settings |
| `ASETUKSET` | bit 23 (+ 12) | Full settings |
| `KAYTTOOIKEUDET` | bit 25 | Manage user rights |
| `OMISTAJA` | bit 26 | Owner |
| `TOSITE_KOMMENTTI` | bit 19 | Comment on vouchers |
| `KIERTO_SELAAMINEN` | bit 24 | Browse workflow |
| `MAKSETTAVAKSI` | bit 28 | Mark for payment |
| `MAKSETTAVAT` | bit 29 | View payables |

**Predefined role values** (TEXT stored in `kirjanpito_rooli.oikeudet`):

| Role | Value | Description |
|---|---|---|
| KIRJANPITAJA | `33554431` | Full access (all bits set) |
| Invoicer | `98416` | Invoice create + send + selaus |
| Viewer | `1` | TOSITE_SELAUS only |

**Helper function**:
```typescript
onkoOikeutta(myonnetyt: bigint, oikeus: bigint): boolean
// Returns true if all bits in `oikeus` are set in `myonnetyt`

oikeudetTokenista(oikeudetStr: string): bigint
// Converts the string from JWT to bigint
```

### 3.3 TositeTila — Voucher States

| Constant | Value | Meaning |
|---|---|---|
| `POISTETTU` | 0 | Deleted (soft delete) |
| `MALLIPOHJA` | 5 | Template |
| `HYLATTY` | 10 | Rejected (workflow) |
| `SAAPUNUT` | 20 | Received (workflow) |
| `TARKASTETTU` | 30 | Checked (workflow) |
| `HYVAKSYTTY` | 40 | Approved (workflow) |
| `LUONNOS` | 50 | Draft |
| `VALMISLASKU` | 80 | Ready invoice |
| `KIRJANPIDOSSA` | 100 | Accounted |
| `LAHETETAAN` | 101 | Sending |
| `LAHETYSVIRHE` | 102 | Send error |
| `LAHETETTYLASKU` | 110 | Sent invoice |
| `TOIMITETTULASKU` | 113 | Delivered invoice |
| `AVATTULASKU` | 114 | Opened invoice |
| `MUISTUTETTU` | 120 | Reminded |

**State groupings**:
- **Workflow states** (tila 10–49): Documents in approval process (`onkoKierrossa()` returns `true` for tila ≥ 20 and < 50)
- **Draft** (tila 50): Editable, not yet posted
- **Accounted** (tila ≥ 100): In books, tila=100 is the standard posted state
- **Invoice states** (tila 80+): Sales invoice lifecycle

**Mutability**: `onkoMuokattavissa()` returns `true` for LUONNOS, MALLIPOHJA, and VALMISLASKU only.

**TositeVirhe bitmask** (7 flags):

| Flag | Bit | Meaning |
|---|---|---|
| `PVMPUUTTUU` | 0 | Date missing |
| `PVMLUKITTU` | 1 | Date is in a locked period |
| `PVMALV` | 2 | VAT period mismatch |
| `EITASMAA` | 3 | Debit ≠ credit |
| `TILIPUUTTUU` | 5 | Account missing |
| `EIAVOINTAKUTTA` | 6 | No open fiscal year |
| `EITASMAAPVM` | 7 | Entry date outside period |

**VientiTyyppi** (entry line type):

| Constant | Value | Purpose |
|---|---|---|
| `KIRJAUS` | 1 | Normal journal entry line |
| `ALVKIRJAUS` | 3 | VAT adjustment entry |
| `OSTO` | 100 | Purchase invoice line |
| `MYYNTI` | 200 | Sales invoice line |
| `SUORITUS` | 300 | Payment/settlement line |

### 3.4 AlvKoodi — VAT Type Codes

| Constant | Value | Description |
|---|---|---|
| `EIALV` | 0 | No VAT treatment |
| `MYYNNIT_NETTO` | 11 | Domestic sales (net) |
| `YHTEISOM_MYYNNIT` | 12 | EU goods sales |
| `RAKENNUSPALVELU_MYYNTI` | 14 | Construction services sales |
| `MARGINAALI_MYYNTI` | 15 | Margin scheme sales |
| `MYYNNIT_BRUTTO` | 16 | Domestic sales (gross) |
| `OSTOT_NETTO` | 21 | Deductible purchases (net) |
| `YHTEISOM_OSTOT` | 22 | EU goods acquisitions |
| `RAKENNUSPALVELU_OSTO` | 24 | Reverse charge purchases |
| `TAVAROIDEN_TUONTI` | 25 | Imports of goods |
| `MARGINAALI_OSTO` | 26 | Margin scheme purchases |
| `OSTOT_BRUTTO` | 27 | Deductible purchases (gross) |
| `ALVKIRJAUS` | 44 | VAT adjustment (internal) |
| `MAKSUPERUSTEINEN_MYYNTI` | 51 | Cash-basis sales (pending) |
| `MAKSUPERUSTEINEN_MYYNTI_MAKSETTU` | 52 | Cash-basis sales (paid) |
| `MAKSUPERUSTEINEN_OSTO` | 61 | Cash-basis purchases (pending) |
| `MAKSUPERUSTEINEN_OSTO_MAKSETTU` | 62 | Cash-basis purchases (paid) |

**Standard Finnish VAT rates** (2024):

| Constant | Rate |
|---|---|
| `AlvProsentti.NOLLA` | 0% |
| `AlvProsentti.ALENNETTU_1` | 10% |
| `AlvProsentti.ALENNETTU_2` | 14% |
| `AlvProsentti.YLEINEN` | 25.5% |

Helper functions: `onkoOstokoodi(koodi)` — true for codes 20–69; `onkoMyyntikoodi(koodi)` — true for codes 10–19.

### 3.5 Validators (Zod)

All validators are in `packages/domain/src/validators.ts`.

**IBAN** (`ibanSchema`):
- Strips non-alphanumeric characters, uppercases
- Finnish IBAN: must be exactly 18 characters (`FI` + 16 digits)
- General: 10–32 chars, starts with two letters + two digits
- Validation: ISO 7064 mod-97 algorithm; `ibanModulo()` must equal 1

**Finnish reference number** (`viiteSchema`):
- Standard viite: 4–23 digits; check digit uses weights 7-3-1 cycling right-to-left; `(10 - (sum % 10)) % 10`
- RF-viite: starts with `RF` + 2 check digits; validated via IBAN mod-97 algorithm

**Y-tunnus** (`ytunnusSchema`):
- Format: `1234567-8` (regex `/^\d{7}-\d$/`)
- Weights: `[7, 9, 10, 5, 8, 4, 2]`; `sum % 11`; remainder=0 → check=0; remainder=1 → invalid; else `check = 11 - remainder`

**Date** (`pvmSchema`):
- Format: `YYYY-MM-DD` (regex + `Date.parse` validity check)

**Tosite** (`tositeSchema`):
- `pvm` (required, pvmSchema), `tyyppi` (int ≥ 0), `tila` (int ≥ 0)
- Optional: `otsikko` (max 200), `sarja` (max 10), `viite` (max 64), `erapvm`, `laskupvm`

---

## 4. Chart of Accounts Package (@kitsas/tilikartat)

Static JSON data copied from the Qt app. Located in `packages/tilikartat/`.

### 4.1 Organisation Types and File Structure

Each org type has its own subdirectory:

```
packages/tilikartat/
├── yritys/
│   ├── tilit.json
│   ├── asetukset.json
│   └── raportit.json
├── yhdistys/
│   ├── tilit.json
│   ├── asetukset.json
│   └── raportit.json
├── asoy/
│   ├── tilit.json
│   ├── asetukset.json
│   └── raportit.json
└── yksityistalous/
    ├── tilit.json
    ├── asetukset.json
    └── raportit.json
```

The package is consumed using `createRequire(import.meta.url)` because it ships CommonJS JSON, and the API is ESM.

### 4.2 tilit.json Schema

Each entry in the `tilit` array:

```json
{
  "numero": 1000,
  "tyyppi": "A",
  "nimi": { "fi": "Kassatili", "sv": "Kassekonto", "en": "Cash account" },
  "poistotili": 1234,        // optional: depreciation account
  "tasaerapoisto": 10        // optional: straight-line depreciation %
}
```

**Account type codes**:

| Code | Category | Description |
|---|---|---|
| `H1` | Header | Level-1 heading |
| `H2` | Header | Level-2 heading |
| `H4` | Header | Level-4 heading |
| `APT` | Posting | Asset/balance-sheet posting account |
| `A` | Posting | Normal asset |
| `B` | Posting | Liability / equity |
| `C` | Posting | Income / revenue |
| `CL` | Posting | Sales revenue (income statement) |
| `D` | Posting | Expense / cost |
| `BE` | Posting | Balance-sheet equity |

### 4.3 asetukset.json Format

Contains default settings for the org type:

- `kieli` — default language
- `muoto` — legal form options
- `laajuudet` — scope options (e.g., micro, SME)
- `tositesarjat` — default voucher series (e.g., "MY" for myyntilasku)
- `maksutavat` — payment method codes
- `laskutus` — invoice defaults (payment terms, late interest)
- `alvtilit` — VAT account numbers (output VAT, input VAT)

### 4.4 raportit.json DSL Format

A map of report type → report definition:

```json
{
  "tulos": {
    "nimi": { "fi": "Tuloslaskelma", "en": "Income Statement" },
    "rivit": [
      { "fi": "LIIKEVAIHTO", "en": "TURNOVER", "L": "30..39 S *", "M": "bold" },
      { "fi": "Myynti", "en": "Sales", "L": "30..34", "V": 1 }
    ]
  }
}
```

**DSL L-field grammar** (see Section 7.3 for full documentation).

---

## 5. Database Schema

### 5.1 Global Tables (public schema)

These tables are NOT managed by Drizzle migrations — they must be provisioned manually.

**`public.kayttaja`** — system users

| Column | Type | Notes |
|---|---|---|
| `id` | SERIAL PK | |
| `email` | TEXT UNIQUE | login identifier |
| `salasana_hash` | TEXT | Argon2id hash |
| `nimi` | TEXT | display name (optional) |
| `on_admin` | BOOLEAN | system administrator flag |

**`public.kirjanpito`** — ledger registry

| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | |
| `nimi` | TEXT | ledger display name |
| `tyyppi` | TEXT | `yritys` / `yhdistys` / `asoy` / `yksityistalous` |

**`public.kirjanpito_rooli`** — user–ledger rights

| Column | Type | Notes |
|---|---|---|
| `kirjanpito` | UUID FK → kirjanpito.id | |
| `kayttaja` | INT FK → kayttaja.id | |
| `oikeudet` | TEXT | bitmask as decimal string |

Primary key: (`kirjanpito`, `kayttaja`).

### 5.2 Per-Book Tables (book_{uuid} schema)

All 18 tables are created by `luoKirjanpito()` / `luoSkeemaDDL()` in `kirjanpitoAlustus.ts`.

---

**`Asetus`** — key-value settings store

| Column | Type | Notes |
|---|---|---|
| `avain` | VARCHAR(128) PK | setting key |
| `arvo` | TEXT | setting value |
| `muokattu` | TIMESTAMPTZ | last modified |

---

**`Tilikausi`** — fiscal years

| Column | Type | Notes |
|---|---|---|
| `alkaa` | DATE PK | start date |
| `loppuu` | DATE UNIQUE NOT NULL | end date |
| `json` | TEXT | extra metadata (locked flag, closing date) |

---

**`Tili`** — chart of accounts

| Column | Type | Notes |
|---|---|---|
| `numero` | INTEGER PK | account number |
| `tyyppi` | VARCHAR(10) NOT NULL | account type code (A, B, C, CL, D, H1, …) |
| `iban` | VARCHAR(32) | bank account (bank accounts only) |
| `json` | TEXT | `{nimi: {fi, sv, en}, ...}` |
| `muokattu` | TIMESTAMPTZ | |

---

**`Otsikko`** — chart heading rows

| Column | Type | Notes |
|---|---|---|
| `numero` | INTEGER NOT NULL | account number |
| `taso` | INTEGER NOT NULL | heading level |
| `json` | TEXT | `{nimi: {fi, sv, en}}` |
| `muokattu` | TIMESTAMPTZ | |

Primary key: (`numero`, `taso`).

---

**`Kohdennus`** — cost centers / projects

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER PK, identity | id=0 = Yleinen (General), seeded with OVERRIDING SYSTEM VALUE |
| `tyyppi` | INTEGER NOT NULL | 0=general, 1=project, 2=cost center, 3=team |
| `kuuluu` | INTEGER | parent kohdennus (self-reference) |
| `json` | TEXT | `{nimi: {fi, sv, en}}` |

Constraint: `tyyppi IN (0,1,2,3)`.

---

**`Ryhma`** — partner groups

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER PK, identity | |
| `nimi` | VARCHAR(255) | group name |
| `json` | TEXT | extra data |

---

**`Kumppani`** — customers and suppliers (partners)

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER PK, identity | |
| `nimi` | VARCHAR(255) | name (indexed) |
| `alvtunnus` | VARCHAR(20) | VAT number / Y-tunnus |
| `json` | TEXT | `{osoite, postinumero, kaupunki, ...}` |

---

**`KumppaniIban`** — partner bank accounts

| Column | Type | Notes |
|---|---|---|
| `iban` | VARCHAR(30) PK | IBAN number |
| `kumppani` | INTEGER FK → Kumppani.id (CASCADE) | |

---

**`KumppaniRyhmassa`** — partner–group membership (many-to-many)

| Column | Type | Notes |
|---|---|---|
| `kumppani` | INTEGER FK → Kumppani.id (CASCADE) | |
| `ryhma` | INTEGER FK → Ryhma.id (CASCADE) | |

Primary key: (`kumppani`, `ryhma`).

---

**`Tosite`** — vouchers / documents

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER PK, identity | |
| `pvm` | DATE | voucher date |
| `tyyppi` | INTEGER | voucher type (1–9; 6=myyntilasku, 9=tilinpäätös) |
| `tila` | INTEGER DEFAULT 100 | TositeTila value |
| `tunniste` | INTEGER | sequential number within series |
| `sarja` | VARCHAR(10) | series code (e.g., "MY") |
| `otsikko` | TEXT | description |
| `kumppani` | INTEGER FK → Kumppani.id | |
| `laskupvm` | DATE | invoice date |
| `erapvm` | DATE | due date |
| `viite` | VARCHAR(64) | Finnish reference number |
| `json` | TEXT | extra data |

Indexes: `pvm`, `tyyppi`, `tila`.

---

**`Tositeloki`** — audit log

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER PK, identity | |
| `tosite` | INTEGER FK → Tosite.id | |
| `aika` | TIMESTAMPTZ DEFAULT NOW() | |
| `data` | TEXT | JSON audit payload |
| `userid` | INTEGER | acting user |
| `tila` | INTEGER | state after action |

Index: `tosite`.

---

**`Vienti`** — accounting entry lines (journal lines)

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER PK, identity | |
| `rivi` | INTEGER NOT NULL | line number within voucher |
| `tosite` | INTEGER FK → Tosite.id (CASCADE) | |
| `tyyppi` | INTEGER DEFAULT 0 | VientiTyyppi |
| `pvm` | DATE | entry date |
| `tili` | INTEGER FK → Tili.numero (RESTRICT) | |
| `kohdennus` | INTEGER DEFAULT 0 FK → Kohdennus.id (RESTRICT) | |
| `selite` | TEXT | description |
| `debetsnt` | BIGINT | debit amount in cents |
| `kreditsnt` | BIGINT | credit amount in cents |
| `eraid` | INTEGER | linked era (open invoice) |
| `alvprosentti` | NUMERIC(5,2) | VAT percentage |
| `alvkoodi` | INTEGER | AlvKoodi value |
| `kumppani` | INTEGER FK → Kumppani.id | |
| `jaksoalkaa` | DATE | accrual period start |
| `jaksoloppuu` | DATE | accrual period end |
| `arkistotunnus` | VARCHAR(32) | archive reference |
| `json` | TEXT | extra data |

Constraint: `debetsnt = 0 OR kreditsnt = 0` (debit XOR credit).
Indexes: `tosite`, `pvm`, `tili`, `kohdennus`.

---

**`Merkkaus`** — entry–cost-center allocation (many-to-many)

| Column | Type | Notes |
|---|---|---|
| `vienti` | INTEGER FK → Vienti.id (CASCADE) | |
| `kohdennus` | INTEGER FK → Kohdennus.id (CASCADE) | |

Primary key: (`vienti`, `kohdennus`).

---

**`Liite`** — voucher attachments

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER PK, identity | |
| `tosite` | INTEGER FK → Tosite.id (CASCADE) | |
| `nimi` | TEXT | original filename |
| `roolinimi` | VARCHAR(16) | role within voucher (unique per tosite) |
| `tyyppi` | TEXT | MIME type |
| `sha` | TEXT | SHA-256 hex digest |
| `storage_key` | TEXT | S3 object key (`{tositeId}/{sha}-{filename}`) |
| `luotu` | TIMESTAMPTZ DEFAULT NOW() | |
| `json` | TEXT | extra data |

Indexes: `tosite`; unique constraint on (`tosite`, `roolinimi`).

---

**`Tuote`** — product catalog

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER PK, identity | |
| `nimike` | VARCHAR(255) | product name |
| `json` | TEXT | `{kuvaus, ahinta, alvprosentti, tili, ...}` |

---

**`Rivi`** — invoice line items

| Column | Type | Notes |
|---|---|---|
| `tosite` | INTEGER FK → Tosite.id (CASCADE) | |
| `rivi` | INTEGER NOT NULL | line number |
| `tuote` | INTEGER | optional FK → Tuote.id |
| `myyntikpl` | REAL | quantity sold |
| `ostokpl` | REAL | quantity purchased |
| `ahinta` | REAL DEFAULT 0.0 | unit price |
| `json` | TEXT | `{selite, alvprosentti}` |

Primary key: (`tosite`, `rivi`). Index: `tosite`.

---

**`Vakioviite`** — standing reference numbers (recurring payments)

| Column | Type | Notes |
|---|---|---|
| `viite` | INTEGER PK | reference number |
| `tili` | INTEGER FK → Tili.numero (CASCADE) | |
| `kohdennus` | INTEGER FK → Kohdennus.id (CASCADE) | |
| `otsikko` | TEXT | description |
| `alkaen` | DATE | valid from |
| `paattyen` | DATE | valid until |
| `json` | TEXT | extra data |

---

**`AlvIlmoitus`** — VAT declarations

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER PK, identity | |
| `alkupvm` | DATE NOT NULL | period start |
| `loppupvm` | DATE NOT NULL | period end |
| `json` | TEXT | declaration data + submission status |
| `luotu` | TIMESTAMPTZ DEFAULT NOW() | |

---

**`Budjetti`** — budget

| Column | Type | Notes |
|---|---|---|
| `tilikausi` | DATE FK → Tilikausi.alkaa | |
| `kohdennus` | INTEGER FK → Kohdennus.id | |
| `tili` | INTEGER FK → Tili.numero | |
| `sentti` | BIGINT | budgeted amount in cents |

Primary key: (`tilikausi`, `kohdennus`, `tili`).

---

### 5.3 Key Design Decisions

- **Monetary values** always stored as `BIGINT` (cents). Never `NUMERIC(10,2)` or `REAL`.
- **JSON columns** stored as `TEXT` (not `jsonb`) to avoid schema migrations when the JSON structure evolves.
- **`Kohdennus` id=0** (Yleinen/General) must exist in every book schema. It is inserted with `OVERRIDING SYSTEM VALUE` because the column is a `GENERATED ALWAYS AS IDENTITY` column.
- **FK to `public.kirjanpito`**: the DDL skips `ALTER TABLE ... REFERENCES "public".kirjanpito` constraints because they do not work across schemas in multi-tenant mode.
- **SQLite → PostgreSQL differences**: `AUTOINCREMENT` → `GENERATED ALWAYS AS IDENTITY`; `BLOB` → `TEXT` (`storage_key`); `TEXT` dates → `DATE`/`TIMESTAMPTZ`; `json TEXT` → remains `TEXT`.

---

## 6. Authentication & Authorization

### 6.1 Two-Token System

**Global JWT** (access token):
- Expiry: 15 minutes
- Payload: `{ sub: number, email: string, isAdmin: boolean }`
- Signed with `JWT_SECRET`

**Book-scoped JWT** (access token with ledger context):
- Expiry: 15 minutes
- Payload: `{ sub: number, email: string, bookId: string, oikeudet: string, isAdmin: boolean }`
- `oikeudet` is the decimal string representation of the 25-bit permission bitmask

**Refresh token** (httpOnly cookie):
- Expiry: 7 days
- Cookie: `refreshToken`, `httpOnly: true`, `sameSite: strict`, `secure: true` (in production)
- Cookie path restricted to `/api/v1/auth/refresh`
- Payload: `{ sub, email, type: "refresh", isAdmin }`

### 6.2 Auth Endpoints

| Method | Path | Description |
|---|---|---|
| POST | `/api/v1/auth/token` | Login — body: `{email, salasana}` → `{token, email, isAdmin}` + sets refresh cookie |
| POST | `/api/v1/auth/refresh` | Refresh — uses httpOnly cookie → `{token, isAdmin}` |
| POST | `/api/v1/auth/logout` | Logout — clears refresh cookie (requires valid global JWT) |
| POST | `/api/v1/books/:id/access` | Get book-scoped JWT — requires global JWT → `{token}` |

### 6.3 Middleware

Defined in `apps/api/src/auth/middleware.ts`:

| Middleware | Condition | Response |
|---|---|---|
| `vaatiKirjautuminen` | Valid global JWT in `Authorization: Bearer` header | 401 if missing/invalid |
| `vaatiAdmin` | Valid JWT + `isAdmin === true` | 403 if not admin |
| `vaatiKirjanpitoOikeus(oikeus)` | Valid book-scoped JWT with `oikeudet` bitmask containing the required bits | 401 if no JWT, 403 if bits not set |

Admin users bypass `kirjanpito_rooli` checks and always receive full `KIRJANPITAJA` rights when accessing any ledger via `POST /books/:id/access`.

### 6.4 Client-Side Auth Flow

On page load, `App.tsx` attempts silent restore:
1. If `token` already in memory → skip
2. `POST /api/v1/auth/refresh` (sends cookie) → global JWT
3. If `bookId` persisted in localStorage → `POST /books/:id/access` → book JWT
4. Both tokens stored in `authStore` (in memory only; `email` and `bookId` persisted)

---

## 7. API Reference (apps/api)

All endpoints served under base path `/api/v1`.
Book-scoped endpoints use prefix `/api/v1/books/:bookId`.

### 7.1 Endpoint Table

#### Group 1 — Health

| Method | Path | Auth | Purpose | Response |
|---|---|---|---|---|
| GET | `/api/v1/health` | None | Health check (Docker) | `{ok: true}` |

---

#### Group 2 — Auth (`/api/v1/auth`)

| Method | Path | Auth | Purpose | Key Body | Response |
|---|---|---|---|---|---|
| POST | `/auth/token` | None | Login | `{email, salasana}` | `{token, email, isAdmin}` + refresh cookie |
| POST | `/auth/refresh` | Refresh cookie | Get new access token | — | `{token, isAdmin}` |
| POST | `/auth/logout` | Global JWT | Logout | — | `{ok: true}` |

---

#### Group 3 — Books / Info (`/api/v1/books`)

| Method | Path | Auth | Purpose | Response |
|---|---|---|---|---|
| GET | `/books` | Global JWT | List user's ledgers | `[{id, nimi, tyyppi, oikeudet?}]` |
| POST | `/books/:id/access` | Global JWT | Get book-scoped JWT | `{token}` |

---

#### Group 4 — Admin (`/api/v1/admin`)

| Method | Path | Auth | Purpose | Key Body |
|---|---|---|---|---|
| GET | `/admin/users` | isAdmin | List all users | — |
| POST | `/admin/users` | isAdmin | Create user | `{email, salasana, nimi?, on_admin?}` |
| PUT | `/admin/users/:id` | isAdmin | Update user | `{email?, nimi?, salasana?, on_admin?}` |
| DELETE | `/admin/users/:id` | isAdmin | Delete user (409 if has roles) | — |
| POST | `/admin/books` | isAdmin | Create ledger | `{nimi, tyyppi, alkaa, loppuu}` |
| PUT | `/admin/books/:id` | isAdmin | Rename ledger | `{nimi}` |
| DELETE | `/admin/books/:id` | isAdmin | Delete ledger (DROP SCHEMA) | — |
| GET | `/admin/books/:id/users` | isAdmin | List users with rights | — |
| POST | `/admin/books/:id/users` | isAdmin | Grant/update user rights | `{kayttajaId, oikeudet}` |
| DELETE | `/admin/books/:id/users/:userId` | isAdmin | Revoke user rights | — |
| POST | `/admin/books/import` | isAdmin | Import .kitsas file (5 min timeout) | multipart `file` + `?tyyppi=` |

---

#### Group 5 — Init (`/books/:bookId`)

| Method | Path | Auth | Purpose | Response |
|---|---|---|---|---|
| GET | `/init` | Book JWT | Bootstrap data | `{tilit, otsikot, tilikaudet, asetukset, kohdennukset}` |

---

#### Group 6 — Tositteet — Vouchers (`/books/:bookId`)

| Method | Path | Permission | Purpose | Key Params |
|---|---|---|---|---|
| GET | `/tositteet` | TOSITE_SELAUS | List vouchers | `?luonnos`, `?saapuneet`, `?malli`, `?kaikki`, `?alkupvm`, `?loppupvm`, `?tyyppi`, `?kumppani` |
| GET | `/tositteet/:id` | TOSITE_SELAUS | Get voucher + viennit + liitteet | — |
| POST | `/tositteet` | TOSITE_LUONNOS | Create voucher + viennit | `{pvm, tyyppi, tila?, otsikko?, viennit?[]}` |
| PUT | `/tositteet/:id` | TOSITE_MUOKKAUS | Replace voucher + viennit | same as POST |
| PATCH | `/tositteet/:id` | TOSITE_MUOKKAUS | Partial update (tila, otsikko) | `{tila?, otsikko?}` |
| DELETE | `/tositteet/:id` | TOSITE_MUOKKAUS | Soft-delete (sets tila=0) | — |

Default list filter: `tila ≥ KIRJANPIDOSSA`. Soft delete sets `tila = POISTETTU` (no physical deletion).

---

#### Group 7 — Viennit — Entry Lines (`/books/:bookId`)

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/viennit` | TOSITE_SELAUS | List entry lines with optional date/account filter |

---

#### Group 8 — Liitteet — Attachments (`/books/:bookId`)

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/tositteet/:id/liitteet` | TOSITE_SELAUS | List attachments for voucher |
| GET | `/liitteet/:id/url` | TOSITE_SELAUS | Get 15-min S3 presigned URL |
| POST | `/tositteet/:id/liitteet` | TOSITE_MUOKKAUS | Upload file (multipart, max 50 MB) |
| DELETE | `/liitteet/:id` | TOSITE_MUOKKAUS | Delete attachment (also deletes from S3) |

S3 storage key format: `{tositeId}/{sha256hex}-{original_filename}`.

---

#### Group 9 — Myyntilasku — Sales Invoices (`/books/:bookId`)

| Method | Path | Permission | Purpose | Notes |
|---|---|---|---|---|
| GET | `/myyntilasku` | LASKU_SELAUS | List invoices | `?tila=luonnos|lahetetty|kaikki` |
| GET | `/myyntilasku/:id` | LASKU_SELAUS | Get invoice + rivit + yhteensa | |
| POST | `/myyntilasku` | LASKU_LAATIMINEN | Create invoice | Auto-assigns `tunniste` + `viite` |
| PUT | `/myyntilasku/:id` | LASKU_LAATIMINEN | Replace invoice + rivit | |
| PATCH | `/myyntilasku/:id` | LASKU_LAATIMINEN | Change tila | `{tila}` |
| GET | `/myyntilasku/:id/finvoice` | LASKU_SELAUS | FinVoice 3.0 XML download | `Content-Type: application/xml` |
| GET | `/myyntilasku/:id/pdf` | LASKU_SELAUS | Finnish invoice PDF | Page 1: invoice; Page 2: TILISIIRTO + barcode |
| POST | `/myyntilasku/:id/laheta` | LASKU_LAHETTAMINEN | Send invoice (placeholder) | Sets tila=LAHETETTYLASKU |
| GET | `/myyntilasku/viite/:pohja` | LASKU_SELAUS | Compute reference number | Returns `{viite}` |

---

#### Group 10 — Ostolasku — Purchase Invoices (`/books/:bookId`)

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/ostolasku` | TOSITE_SELAUS | List purchase invoices (tila filter) |

---

#### Group 11 — Tilit — Chart of Accounts (`/books/:bookId`)

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/tilit` | TOSITE_SELAUS | All accounts + headers |
| GET | `/tilit/:numero` | TOSITE_SELAUS | Single account |
| POST | `/tilit` | PERUSASETUKSET | Create account (409 if exists) |
| PUT | `/tilit/:numero` | PERUSASETUKSET | Update account (nimi, tyyppi, iban) |
| DELETE | `/tilit/:numero` | PERUSASETUKSET | Delete account (409 if in use) |

---

#### Group 12 — Kumppanit — Partners (`/books/:bookId`)

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/kumppanit` | TOSITE_SELAUS | List partners (`?haku=name`, max 200) |
| GET | `/kumppanit/:id` | TOSITE_SELAUS | Get partner |
| POST | `/kumppanit` | TOSITE_MUOKKAUS | Create partner |
| PUT | `/kumppanit/:id` | TOSITE_MUOKKAUS | Update partner |
| DELETE | `/kumppanit/:id` | TOSITE_MUOKKAUS | Delete partner (409 if referenced) |

---

#### Group 13 — Asiakkaat / Toimittajat — Filtered Partner Lists (`/books/:bookId`)

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/asiakkaat` | TOSITE_SELAUS | List partners who appear as kumppani in sales vouchers |
| GET | `/toimittajat` | TOSITE_SELAUS | List partners who appear as kumppani in purchase vouchers |

---

#### Group 14 — Asetukset — Settings (`/books/:bookId`)

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/asetukset` | TOSITE_SELAUS | All settings as `{key: value}` map |
| GET | `/asetukset/:avain` | TOSITE_SELAUS | Single setting |
| PUT | `/asetukset/:avain` | PERUSASETUKSET | Set single value |
| POST | `/asetukset` | PERUSASETUKSET | Batch update `{avain: arvo}` map |

---

#### Group 15 — Kohdennus — Cost Centers (`/books/:bookId`)

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/kohdennus` | TOSITE_SELAUS | List all cost centers |
| GET | `/kohdennus/:id` | TOSITE_SELAUS | Get single cost center |
| POST | `/kohdennus` | PERUSASETUKSET | Create cost center |
| DELETE | `/kohdennus/:id` | PERUSASETUKSET | Delete cost center |

---

#### Group 16 — Saldot — Balances (`/books/:bookId`)

| Method | Path | Permission | Purpose | Key Params |
|---|---|---|---|---|
| GET | `/saldot` | TOSITE_SELAUS | Account balances | `?alkupvm`, `?loppupvm`, `?tili` |

---

#### Group 17 — Tilikaudet — Fiscal Years (`/books/:bookId`)

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/tilikaudet` | TOSITE_SELAUS | List fiscal years |
| POST | `/tilikaudet` | PERUSASETUKSET | Create fiscal year |
| DELETE | `/tilikaudet/:alkaa` | PERUSASETUKSET | Delete fiscal year |

---

#### Group 18 — Raportit — Reports (`/books/:bookId`)

| Method | Path | Permission | Purpose | Key Params |
|---|---|---|---|---|
| GET | `/raportit` | RAPORTIT | List available reports | `?kieli=en` |
| GET | `/raportit/:tyyppi` | RAPORTIT | Run report | `?alkupvm`, `?loppupvm`, `?kieli=en`, `?fmt=json|csv|pdf` |

Response format `json`: `RaporttiTulos` (see 7.3). Format `csv`: `Label,Amount EUR` rows. Format `pdf`: binary PDF stream.

---

#### Group 19 — ALV — VAT Declarations (`/books/:bookId`)

| Method | Path | Permission | Purpose | Key Params |
|---|---|---|---|---|
| GET | `/alv` | ALV_ILMOITUS | List all declarations | — |
| GET | `/alv/laskelma` | ALV_ILMOITUS | Compute VAT breakdown (not saved) | `?alkupvm`, `?loppupvm` |
| POST | `/alv` | ALV_ILMOITUS | Save declaration | `{alkupvm, loppupvm, json?}` |
| POST | `/alv/:id/ilmoita` | ALV_ILMOITUS | Submit to OmaVero (placeholder) | — |

---

#### Group 20 — Tuotteet — Products (`/books/:bookId`)

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/tuotteet` | TOSITE_SELAUS | List products |
| GET | `/tuotteet/:id` | TOSITE_SELAUS | Get product |
| POST | `/tuotteet` | TUOTTEET | Create product |
| PUT | `/tuotteet/:id` | TUOTTEET | Update product |

---

#### Group 21 — Ryhmat — Partner Groups (`/books/:bookId`)

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/ryhmat` | TOSITE_SELAUS | List groups |
| POST | `/ryhmat` | RYHMAT | Create group |
| DELETE | `/ryhmat/:id` | RYHMAT | Delete group |

---

#### Group 22 — Vakioviite — Standing References (`/books/:bookId`)

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/vakioviite` | TOSITE_SELAUS | List standing references |
| POST | `/vakioviite` | PERUSASETUKSET | Create standing reference |
| DELETE | `/vakioviite/:viite` | PERUSASETUKSET | Delete standing reference |

---

#### Group 23 — Era — Open Invoices (`/books/:bookId`)

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/era` | TOSITE_SELAUS | List open invoice eras (unpaid) |

---

#### Group 24 — Budjetti — Budget (`/books/:bookId`)

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/budjetti` | BUDJETTI | Get budget for tilikausi + kohdennus |
| POST | `/budjetti` | BUDJETTI | Save budget rows |

---

#### Group 25 — Arkisto — Archive (`/books/:bookId`)

| Method | Path | Permission | Purpose | Response |
|---|---|---|---|---|
| GET | `/arkisto` | KPHALLINTA | List fiscal years for archiving | `[{alkaa, loppuu, json}]` |
| GET | `/arkisto/:tilikausi` | KPHALLINTA | Download ZIP archive | Binary ZIP: `arkisto.json` + `viennit.csv` + `tositteet.json` + `README.txt` |

---

#### Group 26 — Tilinpäätös — Fiscal Closing (`/books/:bookId`)

| Method | Path | Permission | Purpose | Notes |
|---|---|---|---|---|
| GET | `/tilinpaatos` | TILINPAATOS | List fiscal years with lock status | |
| GET | `/tilinpaatos/:tilikausi/laskelma` | TILINPAATOS | P&L for closing | Returns `{tuotot, kulut, tuototYht, kulutYht, tulos, voiSulkea}` |
| POST | `/tilinpaatos/:tilikausi/suljeTilit` | TILINPAATOS | Create closing voucher (tyyppi=9) | Zeros P&L accounts → account 2251 |
| POST | `/tilinpaatos/:tilikausi/lukitse` | TILINPAATOS | Lock fiscal year | Sets `json.lukittu=true` |
| POST | `/tilinpaatos/:tilikausi/avaa` | TILINPAATOS | Unlock fiscal year | Sets `json.lukittu=false` |

---

#### Group 27 — Tuonti — Import (`/books/:bookId`)

| Method | Path | Permission | Purpose | Notes |
|---|---|---|---|---|
| POST | `/tuonti/kitsas` | ASETUKSET | Import .kitsas SQLite file | 5 min timeout; returns `{ok, tilasto}` |
| POST | `/tuonti/pdf` | TOSITE_MUOKKAUS | PDF heuristic scan | Returns `{ehdotus: {pvm, brutto, viite, otsikko}}` |
| POST | `/tuonti/tiliote` | TOSITE_MUOKKAUS | TITO / CSV bank statement parse | Returns `{tapahtumat[], yhteensa}` |

---

### 7.2 Standard Error Format

All errors return JSON with a Finnish message:

```json
{ "virhe": "Finnish error message" }
```

Common HTTP status codes:

| Code | Meaning |
|---|---|
| 400 | Bad request / validation failed |
| 401 | Not authenticated |
| 403 | Not authorized |
| 404 | Resource not found |
| 409 | Conflict (e.g., account in use, user has roles) |
| 422 | Unprocessable entity (e.g., wrong file format) |
| 500 | Internal server error |

---

### 7.3 Report DSL Engine

The DSL engine is in `apps/api/src/services/raportti.ts`. It reads `raportit.json` from `@kitsas/tilikartat/{org_type}/raportit.json` and produces structured report rows.

**L-field grammar**:

```
L = "<range> [flags...]"
range = "<from>[..<to>]"
flags = S | * | V | M
```

- `from`, `to`: account number prefix (1–4 digits). The engine expands a prefix to a 4-digit range via `etuliiteAlue()`: prefix `30` → accounts `3000..3099`
- `from..to`: range spanning multiple prefixes
- `S` (without `*`): sum line — aggregate balance only
- `*`: include per-account breakdown (`tilit[]` in output)
- `V`: negate display sign (for expense accounts shown as positive)
- `M`: bold styling

**`etuliiteAlue(s: string): [number, number]`**:
- `n = parseInt(s)`, `len = s.length`
- `multiplier = 10^(4 - min(len, 4))`
- Returns `[floor(n * m), floor((n+1)*m) - 1]`

**Processing pipeline**:
1. Load `raportit.json` for the book's org type
2. Query `Vienti` table: `SUM(debetsnt)`, `SUM(kreditsnt)` grouped by `tili`, filtered by date range + `tila ≥ KIRJANPIDOSSA`
3. Compute `saldo = kreditYht - debetYht` per account
4. For each DSL row, sum saldo for accounts within the range
5. Produce `RaporttiRivi[]`

**Output types**:

```typescript
interface RaporttiRivi {
  label: string;        // localised row label
  saldo: number;        // in cents (kredit - debet)
  taso: number;         // indent level (0 = top)
  tyyli: "bold" | "normal";
  negatiivinen: boolean;   // V flag: flip sign for display
  onValiyhteensa: boolean; // S flag: is this a subtotal row
  tilit?: { numero: number; nimi: string; saldo: number }[];
}

interface RaporttiTulos {
  tyyppi: string;
  nimi: string;         // report name (localised)
  alkupvm: string;
  loppupvm: string;
  rivit: RaporttiRivi[];
}
```

---

### 7.4 Key Services

#### kirjanpitoAlustus.ts

`luoKirjanpito(nimi, tyyppi, alkaa, loppuu, creatorId)`:
1. Generate new UUID; derive schema name `book_{uuid_underscored}`
2. `INSERT INTO public.kirjanpito (id, nimi, tyyppi)`
3. `CREATE SCHEMA book_{uuid}` (safe: only `[0-9a-f_]` chars)
4. Execute full DDL in one PostgreSQL transaction (DDL is transactional in PG)
5. Skip `ALTER TABLE ... REFERENCES "public"` FK constraints
6. Seed tilikartta from `@kitsas/tilikartat/{tyyppi}/tilit.json`
7. Seed asetukset from `asetukset.json`
8. Insert initial `Tilikausi` row (`alkaa`, `loppuu`)
9. Insert `Kohdennus` id=0 with `OVERRIDING SYSTEM VALUE`
10. Insert creator into `public.kirjanpito_rooli` with `KIRJANPITAJA` rights

`poistaKirjanpito(bookId)`: Deletes from `public.kirjanpito` + `public.kirjanpito_rooli`, then `DROP SCHEMA book_{uuid} CASCADE`.

`luoSkeemaDDL(bookId, nimi, tyyppi, creatorId)`: Same as `luoKirjanpito` but skips tilikartta seeding (used for `.kitsas` import where data comes from SQLite).

#### viitenumero.ts

`laskeViitenumero(pohja: string | number): string`:
- Converts pohja to string, applies weights 7-3-1 cycling right-to-left
- Check digit = `(10 - (sum % 10)) % 10`
- Returns pohja + check digit

`formatoiViitenumero(viite: string): string`: Groups with spaces for display.

#### pdfLasku.ts

`buildLaskuPdf(params)` → `Promise<Buffer>`:

**Page 1** — Invoice:
- Header: company name, address, contact, VAT number
- Buyer block
- Line items table: selite, qty, unit price, VAT %, VAT amount, total
- VAT summary by rate
- Terms: payment days, late interest

**Page 2** — TILISIIRTO GIRERING payment slip:
- Seller/bank information
- Reference number (formatted with spaces)
- Amount
- Due date
- Code128 barcode (bwip-js): virtual barcode format v4 (52 characters)

**Virtual barcode v4 format** (52 chars):
```
4 + BBAN(16) + EUR(6) + CENTS(2) + 0 + VIITE(20) + YYMMDD(6)
```
Where `BBAN` = IBAN without country/check prefix, `EUR` = euros zero-padded 6 digits, `CENTS` = cents 2 digits.

**Font note**: pdfkit's built-in Helvetica covers ä/ö/å via WinAnsiEncoding/Latin-1; no font embedding required.

#### pdfRaportti.ts

`buildRaporttiPdfAsync(params)` → `Promise<Buffer>`:
- Hierarchical row rendering based on `taso` (indent level)
- Bold rows for M-flagged DSL rows
- Multi-page support
- Header: report name, company name, date range

#### titoParser.ts

`parseTito(sisalto: string)`: Parses Finnish TITO bank statement format (record starts with `T00` or contains `T10` lines). Returns `{tapahtumat: [{pvm, summa, selite, iban?}[]]}`.

`parseCsvTiliote(sisalto: string)`: Parses generic CSV bank statement. Returns same shape.

#### kitsasMigraatio.ts

`suoritaMigraatio(buffer: Buffer, bookId: string, log)` → `Promise<tilasto>`:
1. Open SQLite in-memory with `better-sqlite3` (accepts Buffer directly)
2. For each of 18 tables: read from SQLite, insert into PostgreSQL
3. Identity tables use `OVERRIDING SYSTEM VALUE`; after bulk insert, reset sequence with `ALTER TABLE ... ALTER COLUMN id RESTART WITH n+1`
4. S3 uploads happen BEFORE the transaction (cannot rollback S3 operations)
5. Returns statistics: row counts per table

### 7.5 Plugins & Middleware

Registered in `apps/api/src/index.ts`:

| Plugin | Configuration |
|---|---|
| `@fastify/cors` | Origins from `ALLOWED_ORIGINS` env var (comma-separated) |
| `@fastify/cookie` | Secret from `COOKIE_SECRET` env var |
| `@fastify/jwt` | Secret from `JWT_SECRET` env var |
| `@fastify/rate-limit` | 200 requests/minute per IP |
| `@fastify/multipart` | Max file size: 50 MB |
| `multiTenant` (custom) | `SET search_path = book_{uuid}, public` via `preHandler` |

**BigInt serialization patch** (applied at startup):
```typescript
BigInt.prototype.toJSON = function () { return Number(this); };
```
This ensures monetary `BIGINT` values from Drizzle serialize correctly to JSON numbers.

---

## 8. Frontend Reference (apps/web)

### 8.1 Routing & Route Guards

| Route | Guard | Component | Requirements |
|---|---|---|---|
| `/kirjaudu` | None (public) | `KirjautumisLomake` | — |
| `/` | `SuojattuReitti` | `AloitusSivu` | `token` in authStore |
| `/kirjaus` | `KirjanpitoReitti` | `KirjausSivu` | `token` + `bookId` |
| `/kirjaus/:id` | `KirjanpitoReitti` | `KirjausSivu` | `token` + `bookId` |
| `/selaus` | `KirjanpitoReitti` | `SelausSivu` | `token` + `bookId` |
| `/kierto` | `KirjanpitoReitti` | `KiertoSivu` | `token` + `bookId` |
| `/laskutus` | `KirjanpitoReitti` | `LaskutusSivu` | `token` + `bookId` |
| `/laskutus/uusi` | `KirjanpitoReitti` | `LaskuLomake` | `token` + `bookId` |
| `/laskutus/:id` | `KirjanpitoReitti` | `LaskuLomake` | `token` + `bookId` |
| `/alv` | `KirjanpitoReitti` | `AlvSivu` | `token` + `bookId` |
| `/raportti` | `KirjanpitoReitti` | `RaporttiSivu` | `token` + `bookId` |
| `/arkisto` | `KirjanpitoReitti` | `ArkistoSivu` | `token` + `bookId` |
| `/maaritys` | `KirjanpitoReitti` | `MaaritySivu` | `token` + `bookId` |
| `/kumppanit` | `KirjanpitoReitti` | `KumppaniSivu` | `token` + `bookId` |
| `/tuotteet` | `KirjanpitoReitti` | `TuotteetSivu` | `token` + `bookId` |
| `/admin` | `AdminReitti` | `AdminSivu` | `token` + `isAdmin` |
| `*` | — | Redirect `/` | — |

Guard components:
- `SuojattuReitti`: redirects to `/kirjaudu` if no token
- `KirjanpitoReitti`: redirects to `/kirjaudu` if no token; to `/` if no bookId; wraps content in `AppShell`
- `AdminReitti`: redirects to `/kirjaudu` if no token; to `/` if not isAdmin; wraps content in `AdminShell`

### 8.2 Component Inventory

#### KirjautumisLomake
Login form using react-hook-form + Zod. Fields: email, password (salasana). On submit: `POST /auth/token` → stores global JWT in authStore. Redirects to `/` on success.

#### AloitusSivu
Book selection screen. Fetches `GET /books` and shows a list. Clicking a book calls `POST /books/:id/access`, stores book JWT, and redirects to `/kirjaus`.

#### KirjausSivu
Journal entry editor. Reads optional `:id` route param and loads an existing voucher; otherwise initialises a blank voucher from `kirjausStore`. Contains:
- `TositeOtsikko` — header fields (date, voucher type selector for 9 types, series, description, partner)
- `ViennitTaulukko` — editable entry line table (account number + name autocomplete, VAT code dropdown, VAT % field, debit/kredit amounts, cost center allocation dropdown)
- `LiitteetPaneeli` — attachment panel (list with download via presigned URL, delete, hidden file input for upload) — shown only for saved vouchers
- Live debit/credit totals from `kirjausStore`; save triggers `POST /tositteet` or `PUT /tositteet/:id`

#### SelausSivu
TanStack Table voucher browser with 4 tabs (Accounted/Drafts/Received/All). Features: date range filter, voucher type filter, sortable columns, 25-row pagination. Row click navigates to `/kirjaus/:id`.

#### LaskutusSivu
Invoice list with 3 tabs (Invoices/Drafts/All). Per-row actions: send (PATCH tila), PDF download, FinVoice XML download.

#### LaskuLomake
Invoice creation/editing form. Key features: customer combobox with live search (`GET /kumppanit?haku=`), invoice/due dates, auto-generated reference number, line items table (selite, qty, unit price, VAT %), product selector from catalog (`GET /tuotteet`), live total calculation (netto + alv + brutto), save/draft/send actions.

#### KiertoSivu
Approval workflow page. Groups received vouchers by status (SAAPUNUT/TARKASTETTU/HYVAKSYTTY/HYLATTY). Per-row actions: view (→ `/kirjaus/:id`), check (PATCH tila → TARKASTETTU), approve (→ HYVAKSYTTY), reject (→ HYLATTY).

#### RaporttiSivu
Financial report viewer. Dropdown of all available reports from `GET /raportit`. Date range picker. Renders `RaporttiRivi[]` with indentation, bold rows, and sign-flipped expense rows. Clickable account drill-down rows when `tilit[]` present. CSV download and PDF download buttons.

#### AlvSivu
VAT declaration page. Quarter selector (or custom date range). Calls `GET /alv/laskelma` to compute breakdown. Displays OmaVero field mapping (fields 301–320). Save button posts `POST /alv`. Submit button (placeholder) posts `POST /alv/:id/ilmoita`. Declaration history table from `GET /alv`.

#### ArkistoSivu
Archive and import page. Lists fiscal years from `GET /arkisto`. Download button fetches `GET /arkisto/:tilikausi` ZIP stream. Lock/unlock fiscal year buttons call `POST /tilinpaatos/:tilikausi/lukitse` and `.../avaa`.

#### MaaritySivu
5-tab settings page:
1. **Yritys** — company info (name, address, VAT number, bank IBAN, BIC, contact)
2. **Tilikartta** — chart of accounts viewer/editor
3. **Tilikaudet** — fiscal year management (add, list)
4. **Tilinpäätös** — fiscal year closing wizard (laskelma view → suljeTilit button)
5. **Tuonti** — `.kitsas` SQLite import (`KitsasTuontiPaneeli`)

#### KumppaniSivu
Partner list with 3 tabs (All/Customers/Suppliers). CRUD modal for create/edit. Delete with 409 conflict handling.

#### TuotteetSivu
Product catalog. List view with inline CRUD. Fields: nimike (product name), unit price, VAT rate, account number.

#### AdminSivu
Admin panel with 2 tabs:
- **Users** — full CRUD for `kayttaja` table. Fields: email, name, password, admin flag.
- **Books** — list all ledgers with user rights panel. Create new ledger (name, org type, fiscal year dates). Import `.kitsas` file. User rights sub-panel per ledger: list users, add/remove, change role (KIRJANPITAJA/Invoicer/Viewer radio).

#### AppShell
10-item sidebar navigation for book-scoped pages:
1. Kirjaus (Journal)
2. Selaus (Browse)
3. Laskutus (Invoicing)
4. Kumppanit (Partners)
5. Tuotteet (Products)
6. Alv (VAT)
7. Raportit (Reports)
8. Arkisto (Archive)
9. Kierto (Workflow)
10. Asetukset/Maaritys (Settings)

Admin link shown at bottom if `isAdmin`. Logout button at bottom.

#### AdminShell
Minimal shell for admin pages: Admin page link, Home link, Logout button.

### 8.3 State Management (Zustand)

#### authStore (`src/stores/authStore.ts`)

| Field | Type | Persisted | Description |
|---|---|---|---|
| `token` | `string \| null` | No | Global access JWT (memory only) |
| `email` | `string \| null` | Yes | Logged-in user email |
| `bookId` | `string \| null` | Yes | Selected ledger UUID |
| `bookToken` | `string \| null` | No | Book-scoped JWT (memory only) |
| `isAdmin` | `boolean` | No | Admin flag |
| `isRestoring` | `boolean` | No | True while refresh in progress |

Methods: `kirjaudu(token, email, isAdmin)`, `kirjauduUlos()`, `asetaKirjanpito(bookId, bookToken)`, `asetaRestoring(v)`.

Persisted to localStorage key `kitsas-auth` (only `email` + `bookId` are persisted via `partialize`).

#### kieliStore (`src/stores/kieliStore.ts`)

| Field | Type | Persisted | Default |
|---|---|---|---|
| `kieli` | `"fi" \| "sv" \| "en"` | Yes | `"en"` |

Method: `asetaKieli(kieli)`.

#### kirjausStore (`src/stores/kirjausStore.ts`)

| Field | Type | Description |
|---|---|---|
| `tosite` | `TositeData \| null` | Currently edited voucher |
| `muutettu` | `boolean` | Unsaved changes flag |
| `virheet` | `number` | Error bitmask (`TositeVirhe` flags) |
| `debetYht` | `bigint` | Sum of all debit amounts |
| `kreditYht` | `bigint` | Sum of all credit amounts |

Methods: `lataaTosite()`, `nollaa(pvm?, tyyppi?)`, `paivitaKentta(kentta, arvo)`, `lisaaVienti(v)`, `paivitaVienti(i, partial)`, `poistaVienti(i)`, `laskeYhteissummat()`.

Helper: `onkoTasapainossa(store)` — returns `debetYht === kreditYht`.

### 8.4 API Client & Hooks

#### API Client (`src/api/client.ts`)

```typescript
api.get<T>(polku: string): Promise<T>
api.post<T>(polku: string, data: unknown): Promise<T>
api.put<T>(polku: string, data: unknown): Promise<T>
api.patch<T>(polku: string, data: unknown): Promise<T>
api.delete<T>(polku: string): Promise<T>
api.uploadFile<T>(polku: string, formData: FormData): Promise<T>
api.downloadFile(url: string, filename: string): Promise<void>
api.kirjanpitoPolku(alipolku: string): string
// Builds "/books/{bookId}{alipolku}" using current bookId
```

The client automatically attaches `Authorization: Bearer {bookToken ?? token}` and `credentials: "include"` to every request. `ApiVirhe` is thrown on non-2xx responses with the `virhe` field from the response body.

#### Hook Files (`src/api/`)

| File | Key Hooks |
|---|---|
| `tositteet.ts` | `useTositteet`, `useTosite`, `useUusiTositeMutation`, `usePaivitaTositeMutation`, `usePoistatosite` |
| `laskutus.ts` | `useMyyntilaskut`, `useMyyntilasku`, `useUusiLaskuMutation`, `usePaivitaLaskuMutation`, `useMuutaLaskunTilaMutation`, `useLahetaLaskuMutation` |
| `liitteet.ts` | `useLiitteet`, `useUploadLiiteMutation`, `usePoistaLiiteMutation`, `useLiiteUrl` |
| `raportit.ts` | `useRaporttiLista`, `useRaportti` |
| `alv.ts` | `useAlvLaskelma`, `useAlvIlmoitukset`, `useTallennaAlvMutation`, `useIlmoitaAlvMutation` |
| `maaritys.ts` | `useAsetukset`, `usePaivitaAsetusMutation`, `useTilikaudet`, `useTilinpaatosLaskelma`, `useSuljeTilitMutation` |
| `arkisto.ts` | `useTilikaudet`, `arkistoUrl` |
| `kumppani.ts` | `useKumppanit`, `useUusiKumppaniMutation`, `usePaivitaKumppaniMutation`, `usePoistaKumppaniMutation` |
| `tuotteet.ts` | `useTuotteet`, `useUusiTuoteMutation`, `usePaivitaTuoteMutation` |
| `admin.ts` | `useAdminKayttajat`, `useAdminBooks`, `useBookUsers`, admin CRUD mutations |
| `init.ts` | `useInit` |

### 8.5 i18n

- **`tulkki.json`** at `src/i18n/tulkki.json`: flat JSON with top-level keys for each language (`fi`, `sv`, `en`). Each key maps to the translated string.
- **`useTulkki()` hook**: returns `{ t(key: string): string, kieli: string }`. Reads from `kieliStore`.
- Language persisted to localStorage via `kieliStore` (key `kitsas-kieli`).
- When adding new UI strings: add all three language keys (`fi`, `sv`, `en`) to `tulkki.json`.

---

## 9. Data Flows

### 9.1 Login & Book Selection

```
User enters email + salasana
  → POST /api/v1/auth/token
  → API: bcrypt-verify salasana_hash from public.kayttaja
  → Response: {token (global JWT), email, isAdmin}
  → authStore.kirjaudu(token, email, isAdmin)
  → AloitusSivu: GET /api/v1/books → list of ledgers
  → User clicks book
  → POST /api/v1/books/:id/access (Authorization: Bearer {globalToken})
  → API: checks kirjanpito_rooli, signs book-scoped JWT with oikeudet
  → Response: {token (book JWT)}
  → authStore.asetaKirjanpito(bookId, bookToken)
  → Navigate to /kirjaus
```

### 9.2 Journal Entry Save

```
KirjausSivu mounts
  → kirjausStore.nollaa() OR kirjausStore.lataaTosite() (if :id param)
  → User edits TositeOtsikko + ViennitTaulukko
  → Each edit: paivitaKentta() / paivitaVienti() → muutettu=true
  → laskeYhteissummat() → live totals
  → User clicks Save
  → POST /tositteet (new) OR PUT /tositteet/:id (existing)
    Body: {pvm, tyyppi, tila, otsikko, viennit: [{tili, debet|kredit, selite, alvkoodi, alvprosentti, kohdennus}]}
  → API stores tosite + viennit in transaction
  → Response: {id}
  → LiitteetPaneeli enabled for saved tositeId
  → File upload: POST /tositteet/:id/liitteet (multipart)
    → API: SHA-256 hash → PutObject to S3 → INSERT Liite with storage_key
```

### 9.3 Invoice Creation & Send

```
User navigates to /laskutus/uusi
  → LaskuLomake mounts with empty form
  → Customer combobox: GET /kumppanit?haku={query}
  → Product selector: GET /tuotteet
  → Line item changes: live totals computed in component
  → Save: POST /myyntilasku
    → API: auto-assigns next tunniste in series "MY"
    → auto-computes viite = laskeViitenumero(tunniste)
    → Response: {id, tunniste, viite}
  → PDF download: GET /myyntilasku/:id/pdf
    → buildLaskuPdf() → binary PDF stream
  → FinVoice download: GET /myyntilasku/:id/finvoice
    → buildFinvoiceXml() → UTF-8 XML stream
  → Send: POST /myyntilasku/:id/laheta
    → API: sets tila=LAHETETTYLASKU (placeholder)
```

### 9.4 Report Generation

```
RaporttiSivu mounts
  → GET /raportit → list of {tyyppi, nimi} for org type
  → User selects report + date range
  → GET /raportit/:tyyppi?alkupvm=&loppupvm=&kieli=en&fmt=json
  → API:
    1. haeKirjanpitoTyyppi(bookId) → loads org type
    2. Query Vienti: SUM debetsnt/kreditsnt grouped by tili (date range, tila≥100)
    3. muodostaRaportti(): parse DSL, map saldot → RaporttiRivi[]
  → Response: RaporttiTulos {nimi, alkupvm, loppupvm, rivit[]}
  → Frontend renders hierarchical rows
  → CSV: GET /raportit/:tyyppi?fmt=csv → file download
  → PDF: GET /raportit/:tyyppi?fmt=pdf → binary download via api.downloadFile()
```

### 9.5 VAT Declaration

```
AlvSivu mounts
  → GET /alv → existing declarations list
  → User selects period
  → GET /alv/laskelma?alkupvm=&loppupvm=
  → API: group Vienti by alvkoodi + alvprosentti, map to OmaVero field numbers
  → Response: {erittely[], yhteenveto: {myyntiVerotYht, ostoVehennettyYht, maksettavaAlv}}
  → User reviews breakdown
  → POST /alv {alkupvm, loppupvm, json: erittely} → saves AlvIlmoitus
  → POST /alv/:id/ilmoita → placeholder (logs + marks lahetetty in json)
```

### 9.6 Fiscal Year Closing

```
MaaritySivu → Tilinpäätös tab
  → GET /tilinpaatos/:tilikausi/laskelma
  → API: aggregate CL/C/D accounts → {tuotot, kulut, tulos, voiSulkea}
  → Display P&L summary
  → User clicks "Sulje tilit"
  → POST /tilinpaatos/:tilikausi/suljeTilit
  → API:
    - Creates Tosite (tyyppi=9, pvm=loppupvm, tila=KIRJANPIDOSSA)
    - Zero-out revenue accounts (debet = saldo)
    - Zero-out expense accounts (kredit = saldo)
    - Net result → account 2251 (profit/loss carried forward)
  → Response: {tositeId}
  → User clicks "Lukitse"
  → POST /tilinpaatos/:tilikausi/lukitse
  → API: sets Tilikausi.json.lukittu=true + paatospvm=today
```

### 9.7 .kitsas File Migration

```
AdminSivu (Books tab) → Import .kitsas
  OR MaaritySivu (Tuonti tab, per-book)

For Admin import (POST /admin/books/import):
  → Read .kitsas filename + org type from multipart
  → better-sqlite3 opens SQLite in-memory from Buffer
  → Read company name from SQLite Asetus WHERE avain='nimi'
  → Generate new bookId UUID
  → luoSkeemaDDL(bookId, nimi, tyyppi, userId) — schema + DDL only, no seed
  → SET search_path = book_{uuid}, public
  → suoritaMigraatio(buffer, bookId, log):
    - S3 uploads first (cannot rollback)
    - Insert all 18 tables via PostgreSQL COPY or INSERT
    - OVERRIDING SYSTEM VALUE for identity columns
    - Reset identity sequences after bulk insert
  → Response: {id, nimi, tilasto: {rowcounts per table}}
```

---

## 10. Environment & Deployment

### 10.1 Environment Variables

| Variable | Default | Purpose |
|---|---|---|
| `JWT_SECRET` | (required) | Signs all JWTs. Minimum 32 chars. Generate: `openssl rand -base64 48` |
| `COOKIE_SECRET` | (required) | Signs the refresh cookie |
| `ALLOWED_ORIGINS` | `http://localhost` | CORS allowed origins (comma-separated) |
| `DATABASE_URL` | `postgresql://kitsas:kitsas@postgres:5432/kitsas` | PostgreSQL connection string |
| `POSTGRES_USER` | `kitsas` | Used by docker-compose |
| `POSTGRES_PASSWORD` | `kitsas` | Used by docker-compose |
| `POSTGRES_DB` | `kitsas` | Used by docker-compose |
| `S3_ENDPOINT` | `http://minio:9000` | S3-compatible storage endpoint |
| `S3_REGION` | `auto` | S3 region |
| `S3_ACCESS_KEY` | `minioadmin` | S3 access key |
| `S3_SECRET_KEY` | `minioadmin` | S3 secret key |
| `S3_BUCKET` | `kitsas-liitteet` | S3 bucket name |
| `ADMIN_EMAIL` | `admin@kitsas.local` | Initial admin user (deploy.sh) |
| `ADMIN_PASSWORD` | (auto-generated 16 chars) | Initial admin password (deploy.sh) |
| `NODE_ENV` | — | `production` enables secure cookies |

### 10.2 Docker Compose

Services defined in `docker-compose.yml`:

| Service | Image | Port | Health check |
|---|---|---|---|
| `postgres` | `postgres:16-alpine` | 5432 | `pg_isready` |
| `minio` | `minio/minio` | 9000, 9001 | HTTP HEAD to console |
| `api` | Built from `apps/api` | 3001 | `GET http://127.0.0.1:3001/api/v1/health` |
| `web` | Built from `apps/web` (nginx) | 80 | HTTP GET `http://127.0.0.1:80` |

**Critical gotchas**:
- Health checks must use `http://127.0.0.1:PORT` not `http://localhost:PORT` — BusyBox `wget` resolves `localhost` to IPv6 (`::1`) in Alpine, but Fastify binds IPv4 only
- `api` depends on `postgres` with `condition: service_healthy`; `web` depends on `api` with `condition: service_healthy`
- `docker compose up -d` may exit non-zero when depends_on conditions aren't ready; `deploy.sh` uses `|| true` and polls health independently
- `.npmrc` must be COPY'd into Dockerfile builder stage alongside `package.json`/`pnpm-lock.yaml` for pnpm config to take effect
- `shamefully-hoist=true` in `.npmrc` is required — pnpm's default isolated linker only puts devDeps in root `node_modules/`; runtime deps (`fastify`, `postgres`, etc.) live in `apps/api/node_modules/` which the runner stage doesn't copy

### 10.3 Database Setup

Global tables (`kayttaja`, `kirjanpito`, `kirjanpito_rooli`) are NOT created by Drizzle migrations. They must be provisioned manually:

```sql
CREATE TABLE public.kayttaja (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  salasana_hash TEXT NOT NULL,
  nimi TEXT,
  on_admin BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE public.kirjanpito (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nimi TEXT NOT NULL,
  tyyppi TEXT NOT NULL
);

CREATE TABLE public.kirjanpito_rooli (
  kirjanpito UUID REFERENCES public.kirjanpito(id),
  kayttaja INT REFERENCES public.kayttaja(id),
  oikeudet TEXT NOT NULL,
  PRIMARY KEY (kirjanpito, kayttaja)
);
```

Per-book schemas are created automatically by `luoKirjanpito()` when a new ledger is created via `POST /admin/books` or by `deploy.sh` seeding.

**Drizzle migrations** apply to the per-book schema structure:
```bash
pnpm --filter @kitsas/api db:generate  # generates SQL migration files
pnpm --filter @kitsas/api db:migrate   # applies pending migrations
```

### 10.4 S3 / MinIO

- **Bucket**: `kitsas-liitteet` (default)
- **Object key format**: `{tositeId}/{sha256hex}-{originalFilename}`
- **Presigned URLs**: expire after 900 seconds (15 minutes)
- **Upload flow**: file → SHA-256 hash → `PutObjectCommand` → insert `Liite` row with `storage_key`
- **Important**: S3 uploads happen BEFORE the database transaction when migrating `.kitsas` files (S3 operations cannot be rolled back)
- In production, replace MinIO with AWS S3, Cloudflare R2, or any S3-compatible service by changing the env vars

---

## 11. Key Design Decisions & Conventions

### Money

- Always `bigint` in cents throughout the stack (DB `BIGINT`, Drizzle `bigint`, TypeScript `bigint`)
- Never `float`, `number`, or `NUMERIC` for monetary storage or arithmetic
- `Euro` class in `@kitsas/domain` wraps all arithmetic
- `BigInt.prototype.toJSON = () => Number(this)` patch in API `index.ts` allows monetary bigints to survive JSON serialization (safe for amounts < 2^53 cents, i.e., ~€90 trillion)

### Multi-Tenancy

- `SET search_path = book_{uuid}, public` per request via `multiTenant` preHandler
- Inside `db.transaction()`, use `SET LOCAL search_path = schemaNimi, public` explicitly (fresh connection from pool)
- Schema name `book_{uuid_underscored}` contains only `[0-9a-f_]` characters — safe for `sql.raw()` without risk of injection

### Code Identifiers

- Domain language is **Finnish**: variable names, function names, and domain types use Finnish (`tosite`, `vienti`, `tilikausi`, `kumppani`, `asetus`, etc.)
- UI text is in **English by default** (`kieli='en'`) with Finnish (`fi`) and Swedish (`sv`) also supported

### Database Tables

- PascalCase table names in PostgreSQL (`"Tosite"`, `"Vienti"`)
- camelCase Drizzle ORM variable names (`tosite`, `vienti`)

### API Errors

- All error responses use `{ "virhe": "Finnish error message" }` (never `error` or `message`)

### TypeScript

- `exactOptionalPropertyTypes: true` in all `tsconfig.json` files
- Pattern: `field?: Type | undefined` (not just `field?: Type`)
- Never use `as any`; prefer `as unknown as T` for unavoidable casts

### Voucher Deletion

- Soft delete only: `DELETE /tositteet/:id` sets `tila = POISTETTU (0)`
- Physical rows are never deleted from `Tosite`

### Kohdennus id=0

- The "General" (Yleinen) cost center with `id=0` must exist in every book schema
- Seeded with `INSERT INTO "Kohdennus" ... OVERRIDING SYSTEM VALUE` because `id` is `GENERATED ALWAYS AS IDENTITY`

### Finnish Reference Numbers

- Auto-generated for invoices: `laskeViitenumero(tunniste)` where `tunniste` is the sequential invoice number
- Format: base number + check digit using weights 7-3-1 cycling right-to-left
- RF-viite: uses IBAN mod-97 algorithm

### FinVoice XML

- Version 3.0
- Namespace: `xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"`
- Transmitted by placeholder: `FromIntermediator=KITSASWEB`
- All string fields XML-escaped (& → &amp;, < → &lt;, > → &gt;, " → &quot;)

### Import from Legacy .kitsas

- `better-sqlite3` v9 accepts `Buffer` directly (in-memory DB)
- Native addon must be compiled: `cd node_modules/.pnpm/better-sqlite3@.../better-sqlite3 && npm run build-release`
- S3 uploads precede the DB transaction — partial imports are possible if S3 succeeds but DB fails (by design; S3 objects are immutable and content-addressed by SHA)
