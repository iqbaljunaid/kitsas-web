# Kitsas Web — Handoff Document

**Date:** 2026-03-06
**Branch:** `main`
**Repo:** `/home/jiqbal/repo/kitsas-web`
**Typecheck:** `pnpm typecheck` — 0 errors across all 3 packages

---

## 1. Current State

The application is a full-stack Finnish bookkeeping web app — a browser-based port of the Kitsas Qt desktop app. All six planned implementation phases are code-complete, **plus the tilinpäätös wizard and PDF generation features added this session**. The app typechecks cleanly and runs locally via Docker + pnpm.

### Stack

| Layer | Technology |
|---|---|
| API | Fastify 5, Drizzle ORM, PostgreSQL 16 (per-book schemas), MinIO (S3) |
| Web | React 19, React Router DOM v7, TanStack Query, Zustand, Tailwind CSS |
| Monorepo | pnpm workspaces + Turborepo |
| Shared | `@kitsas/domain` (types, Euro, permissions), `@kitsas/tilikartat` (chart-of-accounts JSON) |

### Routes wired up

```
/kirjaudu            login
/                    book selector (AloitusSivu)
/kirjaus             new voucher
/kirjaus/:id         edit existing voucher
/selaus              voucher browser (4 tabs, filters, pagination)
/kierto              approval workflow (check/approve/reject)
/laskutus            invoice list
/laskutus/uusi       new invoice form
/laskutus/:id        edit invoice
/raportti            DSL-driven report viewer + CSV + PDF export
/alv                 VAT declaration (quarter selector, OmaVero fields, history)
/arkisto             ZIP archive download + bank statement / PDF import
/maaritys            settings (company info, chart of accounts, fiscal years, financial closing)
```

### API surface

29 route files under `apps/api/src/routes/`, all registered at `/api/v1/books/:bookId/*` except auth and `/api/v1/books` list. Every book-scoped request runs `SET search_path = book_{uuid}, public` via the `multiTenant` plugin.

---

## 2. What Was Done This Session

### A. Tilinpäätös Wizard (financial year closing)

Implemented end-to-end fiscal year closing — the final feature gap in the settings module.

#### `apps/api/src/routes/tilinpaatos.ts` — rewritten

Added two new endpoints on top of the existing lock/unlock/list routes:

**`GET /tilinpaatos/:tilikausi/laskelma`**
- Queries all P/L accounts (`Tili.tyyppi IN ('CL','C','D')`)
- Aggregates `Vienti` debets and kredits over the fiscal year date range, restricted to `Tosite.tila >= 100` (booked only)
- Computes per-account net balances: income = kredit − debet; expense = debit − kredit
- Returns `tuotot[]`, `kulut[]`, `tuototYht`, `kulutYht`, `tulos` (signed, cents), `voiSulkea`
- `voiSulkea = false` if year is locked **or** a closing tosite (tyyppi=9, pvm=loppupvm, tila≥100) already exists

**`POST /tilinpaatos/:tilikausi/suljeTilit`**
- Re-runs the same balance calculation
- Guards: 400 if locked, 400 if closing tosite already exists
- Builds balanced Vienti array: income accounts → debet entry; expense accounts → kredit entry; net result → account 2251 (kredit if profit, debet if loss)
- Inserts a tyyppi=9 Tosite with tila=KIRJANPIDOSSA and all viennit
- Returns `{ tositeId: number }`

Shared helpers extracted: `haeTilikausi`, `parseJson`, `tiliNimi`, `laskeSaldot`, `onkoSulkevaTositetta`.

#### `apps/web/src/api/maaritys.ts` — extended

- `TilinpaatosLaskelmaRivi` and `TilinpaatosLaskelma` interfaces
- `useTilinpaatosLaskelma(tilikausi)` TanStack Query hook
- `useSuljeTilitMutation()` — invalidates `tilinpaatos`, `tilinpaatos-laskelma`, and `tositteet` caches on success

#### `apps/web/src/components/maaritys/MaaritySivu.tsx` — extended

- `TilinpaatosTab`: `wizardTilikausi` state; unlocked rows show **Lock** + **Close year ▸** buttons
- `TilinpaatosWizard` component: inline panel with date range, ✕ close, loading/error states
- `LaskelmaPanel` component: income/expense tables, net result row with 2251 annotation, success state with "View voucher →" link to `/kirjaus/:id`
- `formatoiSumma(sentit)` helper using `Intl.NumberFormat("fi-FI", { style: "currency", currency: "EUR" })`

---

### B. PDF Generation (invoice + reports)

#### New files

**`apps/api/src/services/pdfLasku.ts`**
- Pure-JS pdfkit-based Finnish invoice PDF generator
- Page 1: header (seller info + LASKU box), buyer block, 7-column line item table, VAT summary, footer (Eräpäivä + Pankkiviite)
- Page 2: compact header repeat + TILISIIRTO GIRERING payment slip + Code128 barcode
- `buildVirtuaaliviivakodi()` — 52-char Finnish virtual barcode version 4 (BBAN + EUR + CENTS + VIITE + ERAPVM)
- `formatoiViite()` — formats reference number with spaces in groups of 5 from right
- Barcode PNG generated via `bwip-js` (`toBuffer()`) before document creation; embedded as image
- Multi-page overflow: tracks `y` position, adds new page if table reaches bottom margin

**`apps/api/src/services/pdfRaportti.ts`**
- pdfkit-based accounting report PDF
- Header: company name + report title + period + generation date
- Rows indented by `taso*12pt`, bold for `tyyli==="bold"`, double rule for `onValiyhteensa`
- Account drill-down rows always shown in PDF (unlike collapsible UI)
- Page numbers via `doc.bufferedPageRange()`

#### Modified files

**`apps/api/src/routes/myyntilasku.ts`**
- Added `GET /myyntilasku/:id/pdf`: fetches tosite + rivit + kumppani + asetukset, calls `buildLaskuPdf()`, returns `application/pdf`
- Filename: `lasku-{sarja}{tunniste}.pdf`
- Buyer address parsed from `kumppani.json` (keys: osoite, postinumero, kaupunki)

**`apps/api/src/routes/raportit.ts`**
- Added PDF branch before CSV: `if (fmt === "pdf")`
- Fetches company name via `Asetus` table, calls `buildRaporttiPdfAsync()`
- Returns `application/pdf` with filename `{tyyppi}_{alkupvm}_{loppupvm}.pdf`

**`apps/web/src/api/laskutus.ts`**
- Added `laskuPdfUrl(bookId, id)` export

**`apps/web/src/components/laskutus/LaskutusSivu.tsx`**
- Added PDF download link (FileText icon, red hover) per invoice row

**`apps/web/src/components/laskutus/LaskuLomake.tsx`**
- Added PDF + FinVoice download links in header toolbar

**`apps/web/src/components/raportit/RaporttiSivu.tsx`**
- Added `pdfUrl` constant and PDF download link (FileText icon) before CSV link

#### TypeScript fixes (exactOptionalPropertyTypes: true)

- `pdfLasku.ts` `LaskuPdfParams` optional fields changed to `string | null | undefined` to accept `string | undefined` from callers
- `pdfRaportti.ts` `RaporttiPdfParams.yritysNimi` changed to `string | undefined`
- `raportit.ts` Drizzle `RowList` cast via `as unknown as Array<{...}>` before mapping
- `myyntilasku.ts` `r.selite ?? null` to satisfy `string | null` type

---

## 3. What's Next

### High priority

| Item | Notes |
|---|---|
| **Integration / E2E tests** | No integration tests exist. Critical paths (auth, tosite CRUD, tilinpäätös calculation) should be tested against a real DB. |
| **OmaVero API integration** | `POST /alv/:id/ilmoita` is a stub returning `{ ok: true }`. Needs Verohallinto credentials and XML envelope. |
| **FinVoice send** | `POST /myyntilasku/:id/laheta` is a stub. Needs an e-invoice operator (Maventa, OpusCapita) or SMTP fallback. |
| **Permission enforcement** | `vaatiKirjanpitoOikeus(Oikeus.XYZ)` is defined but not applied to any route. The `oikeudet` bitmask is carried in the book-scoped JWT but never checked. |

### Medium priority

| Item | Notes |
|---|---|
| **User management UI** | No web UI for inviting users, managing roles, or changing passwords. |
| **Multi-book support in UI** | No book creation flow in UI — books provisioned via `POST /api/v1/books/:bookId/init`. |
| **Tilinpäätös — opening balances** | Closing wizard zeroes P/L accounts but does not create opening balance entries for the next period. |
| **Pagination on SelausSivu** | Hardcoded 25 rows, client-side. Should be server-side for large books. |
| **Error boundaries** | No React error boundaries. A bad API response can crash the entire app. |

### Low priority / polish

| Item | Notes |
|---|---|
| **i18n completeness** | Some newer components (MaaritySivu, wizard) use hardcoded English strings rather than `useTulkki`. |
| **Tosite tunniste (sequence numbers)** | Only `myyntilasku` auto-assigns sequential `tunniste`. General vouchers have no sequence. |
| **Presigned URL caching** | Attachment presigned URLs expire in 15 min with no client-side expiry tracking. |
| **Dark mode** | Tailwind config has no dark mode variant. |
| **Production Docker hardening** | `docker-compose.yml` exists but not reviewed for secrets management, resource limits, or TLS. |

---

## 4. Open Questions

**Q1: Closing entry account (2251)**
Hardcoded for `yritys` tilikartta. For `yhdistys` and `asoy` the correct retained-earnings account may differ. Should be looked up from `Asetus` or inferred from book type.

**Q2: Negative account balances in laskelma**
If an income account has a net debit balance (e.g. sales returns > sales), it appears in `tuotot` with negative saldo but is skipped in closing viennit. Silent edge case — decision needed: error out, reverse sign, or document as unsupported.

**Q3: Global schema provisioning**
No migration or seed script for `kayttaja`, `kirjanpito`, `kirjanpito_rooli` tables. Should there be a `pnpm db:seed`?

**Q4: Locking vs. closing**
No enforced ordering between suljeTilit and lukitse. Should closing be required before locking?

**Q5: Test user and seed data**
Test user (`test@example.com` / `password123`, book `11111111-1111-1111-1111-111111111111`) is undocumented in code. Should a seed script be added?

---

## 5. Important Decisions Already Made

| Decision | Rationale |
|---|---|
| **Money as `bigint` cents throughout** | Avoids floating-point rounding. `Euro` class in `@kitsas/domain`. `BigInt.prototype.toJSON` patched to serialize as `Number`. |
| **Per-book PostgreSQL schemas** | Each ledger in `book_{uuid}` schema. `multiTenant` plugin sets `search_path` per request. |
| **Two-token auth** | Global JWT (15 min) + httpOnly refresh cookie (7 days). Book-scoped JWT carries `oikeudet` bitmask. |
| **No auto-lock after tilinpäätös** | User retains control; matches Qt app behaviour. |
| **`tyyppi=9` for closing tosite** | Follows Qt app tosite type enum. Guard checks for existing tyyppi=9 on `loppupvm` with tila≥100. |
| **Static tilikartta JSON** | Shipped as `@kitsas/tilikartat`, loaded at `POST /books/:bookId/init`. No runtime editing. |
| **Finnish identifiers in code** | Domain variables, DB columns, route params all Finnish. UI labels English by default. Must be preserved. |
| **pdfkit + bwip-js for PDF** | pdfkit is pure-JS with precise A4 coordinate control; Helvetica covers ä/ö/å (WinAnsiEncoding). bwip-js generates Code128 barcode as PNG buffer before document creation. |
| **Finnish virtual barcode version 4** | 52 chars: `4` + BBAN(16) + EUR(6) + CENTS(2) + `0` + VIITE(20 right-padded) + ERAPVM(6 YYMMDD) |

---

## 6. Key File Map (quick reference)

```
apps/api/src/
  db/schema.ts              — all 18 Drizzle table definitions
  db/migrations/            — Drizzle migration SQL files
  routes/tilinpaatos.ts     — fiscal year closing (5 endpoints incl. laskelma + suljeTilit)
  routes/tositteet.ts       — voucher CRUD
  routes/myyntilasku.ts     — invoice CRUD + FinVoice XML + PDF
  routes/alv.ts             — VAT declarations
  routes/raportit.ts        — report DSL runner + CSV + PDF
  routes/arkisto.ts         — ZIP archive
  routes/tuonti.ts          — TITO/PDF import
  services/raportti.ts      — report DSL engine
  services/pdfLasku.ts      — Finnish invoice PDF (pdfkit + bwip-js)
  services/pdfRaportti.ts   — accounting report PDF (pdfkit)
  services/viitenumero.ts   — Finnish reference number computation
  services/titoParser.ts    — TITO/CSV bank statement parser
  auth/middleware.ts        — vaatiKirjautuminen, vaatiKirjanpitoOikeus
  plugins/multiTenant.ts    — search_path setter

apps/web/src/
  App.tsx                   — all routes
  stores/authStore.ts       — token + bookId (Zustand)
  stores/kirjausStore.ts    — voucher editor state
  api/client.ts             — api.get/post/put/patch/del/uploadFile
  api/maaritys.ts           — settings + tilinpäätös hooks (incl. laskelma + suljeTilit)
  api/laskutus.ts           — invoice hooks + laskuPdfUrl
  components/maaritys/MaaritySivu.tsx   — 4-tab settings + tilinpäätösvelho
  components/kirjaus/KirjausSivu.tsx    — voucher editor
  components/selaus/SelausSivu.tsx      — voucher browser
  components/laskutus/LaskutusSivu.tsx  — invoice list (PDF + FinVoice links)
  components/laskutus/LaskuLomake.tsx   — invoice form (PDF + FinVoice in toolbar)
  components/raportit/RaporttiSivu.tsx  — report viewer (PDF + CSV links)
  i18n/tulkki.json          — fi/sv/en translations

packages/domain/src/
  euro.ts                   — Euro class (bigint arithmetic)
  permissions.ts            — Oikeus bitmask constants + onkoOikeutta()
  tosite.ts                 — TositeTila enum + tositeTilaTeksti()
  alvKoodi.ts               — VAT type codes

packages/tilikartat/
  yritys/ yhdistys/ asoy/   — tilit.json, asetukset.json, raportit.json
```
