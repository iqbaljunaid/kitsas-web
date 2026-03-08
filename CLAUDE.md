# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Language

Code identifiers, variable names, and domain language are in **Finnish**. This is intentional — the app is a Finnish bookkeeping system (port of the Kitsas Qt desktop app). Do not translate Finnish identifiers.

The UI is displayed in **English by default** (`kieliStore` defaults to `"en"`). All three languages (fi/sv/en) are supported via `tulkki.json`. When adding new UI strings, add all three language keys.

## Commands

```bash
# Install dependencies
pnpm install

# Start all dev servers (API on :3001, web on :5173)
pnpm dev

# Start individually
pnpm --filter @kitsas/api dev
pnpm --filter @kitsas/web dev

# Build all
pnpm build

# Run all tests
pnpm test

# Run domain tests only (no DB needed)
pnpm --filter @kitsas/domain test

# Type check all packages
pnpm typecheck

# Database migrations
pnpm --filter @kitsas/api db:generate   # generate Drizzle migration files
pnpm --filter @kitsas/api db:migrate    # apply migrations to DB
```

Tests use **Vitest**. There are no integration tests yet — only unit tests in `packages/domain`.

## Architecture

This is a **pnpm + Turborepo monorepo** with three packages:

### `packages/domain` — `@kitsas/domain`
Shared TypeScript types and pure logic used by both API and web:
- `Euro` — monetary arithmetic using `bigint` (cents). Never use floats for money.
- `Oikeus` — 25-bit permission bitmask constants; `onkoOikeutta()` for permission checks.
- `TositeTila` — voucher state enum. `tositeTilaTeksti(tila, lang)` returns localised label (fi/sv/en).
- `validators.ts` — Zod schemas for IBAN, viite (reference number), Y-tunnus.
- `alvKoodi.ts` — VAT type codes.

### `apps/api` — `@kitsas/api`
**Fastify 5** REST backend (`src/index.ts`):
- All routes registered under `/api/v1` in `src/routes/index.ts`; book-scoped routes use prefix `/api/v1/books/:bookId`
- **Multi-tenancy**: each bookkeeping ledger has its own PostgreSQL schema (`book_{uuid}`). The `multiTenant` plugin (`src/plugins/multiTenant.ts`) sets `SET search_path = book_{uuid}, public` on every request via `preHandler` hook.
- **Auth**: two-token system — global JWT (15 min) + httpOnly refresh cookie (7 days). Book-scoped JWT carries `oikeudet` bitmask. Middleware in `src/auth/middleware.ts`: `vaatiKirjautuminen` and `vaatiKirjanpitoOikeus(Oikeus.XYZ)`.
- **DB**: Drizzle ORM + `postgres` driver. Schema in `src/db/schema.ts` (18 tables). Monetary values stored as `BIGINT` (cents). JSON columns use `text`.
- **File storage**: attachments stored in S3/MinIO; `storage_key` TEXT in `Liite` table, presigned URLs generated on demand (15-min expiry).
- **BigInt serialization**: `BigInt.prototype.toJSON` is patched in `src/index.ts` to return `Number(this)`, so monetary BIGINT values serialize correctly in JSON responses.
- Run with `tsx watch` in dev; compiled with `tsc` for production.

### `apps/web` — `@kitsas/web`
**React 19** SPA with:
- **Routing**: `react-router-dom` v7 in `App.tsx`. Two guard components: `SuojattuReitti` (requires login) and `KirjanpitoReitti` (requires login + selected book). Active routes: `/kirjaus`, `/kirjaus/:id`, `/selaus`, `/kierto`, `/laskutus`, `/laskutus/uusi`, `/laskutus/:id`, `/ostolaskut`, `/raportti`, `/alv`.
- **State**: Zustand stores in `src/stores/` — `authStore` (token + bookId), `kirjausStore` (voucher editor state), `kieliStore` (language, default `"en"`).
- **Data fetching**: TanStack Query (`@tanstack/react-query`) with API client in `src/api/`. `client.ts` exposes `get`, `post`, `put`, `patch`, `del`, and `uploadFile` (multipart/form-data for attachments).
- **UI**: Tailwind CSS + `lucide-react` icons, `clsx`/`tailwind-merge` for conditional classes, `@tanstack/react-table` for sortable/paginated tables.
- **i18n**: `src/i18n/tulkki.json` (fi/sv/en); `useTulkki` hook for translations.
- **Forms**: `react-hook-form` + Zod resolvers.

#### Phase 2 components (complete)
- `components/kirjaus/KirjausSivu.tsx` — entry editor; reads optional `:id` param, loads existing voucher, shows voucher type selector (9 types), entry lines, and `LiitteetPaneeli` for saved vouchers.
- `components/kirjaus/ViennitTaulukko.tsx` — editable entry table with account selector (number + name), VAT code dropdown, VAT % field, and allocation dropdown.
- `components/kirjaus/LiitteetPaneeli.tsx` — attachment panel: list with download (presigned URL) and delete; hidden file input triggers upload.
- `components/selaus/SelausSivu.tsx` — TanStack Table voucher browser; 4 tabs (Accounted/Drafts/Received/All), date-range and type filters, sortable columns, 25-row pagination, row click → `/kirjaus/:id`.
- `components/kierto/KiertoSivu.tsx` — approval workflow; groups received vouchers by status; per-row actions: view, check (→ TARKASTETTU), approve (→ HYVAKSYTTY), reject (→ HYLATTY).
- `api/liitteet.ts` — hooks: `useLiitteet`, `useUploadLiiteMutation`, `usePoistaLiiteMutation`, `useLiiteUrl`.

#### Phase 3 components (complete)
- `components/laskutus/LaskutusSivu.tsx` — invoice list with 3 tabs (Invoices/Drafts/All); per-row send and FinVoice XML download.
- `components/laskutus/LaskuLomake.tsx` — invoice form with customer search (combobox), invoice/due dates, auto-generated reference number, line items (qty/price/VAT%), live totals, save/draft/send actions.
- `api/laskutus.ts` — hooks: `useMyyntilaskut`, `useMyyntilasku`, `useUusiLaskuMutation`, `usePaivitaLaskuMutation`, `useMuutaLaskunTilaMutation`, `useLahetaLaskuMutation`.
- `services/viitenumero.ts` (API) — `laskeViitenumero(pohja)` computes Finnish creditor reference check digit; `formatoiViitenumero` formats with spaces.
- `routes/myyntilasku.ts` (API) — full CRUD + FinVoice 3.0 XML builder + send placeholder; auto-assigns sequential `tunniste` and `viite` per series.

#### Phase 15 components (complete)
- `components/ostolaskut/OstolaskutSivu.tsx` — incoming invoice inbox; 3 tabs (Received/Drafts/All); Upload Invoice button triggers OCR; `OcrModal` for review; Eye → `/kirjaus/:id`, Trash → soft delete.
- `components/ostolaskut/OcrModal.tsx` — OCR result review modal: `KumppaniHaku` (endpoint=toimittajat), invoice/due dates, reference, description, status radio (Received/Draft); single `POST /ostolaskut` multipart submit.
- `api/ostolaskut.ts` — hooks: `useOstolaskut`, `useOstolasku`, `useUusiOstolaskuMutation`, `usePaivitaOstolaskuMutation`, `useMuutaOstolaskunTilaMutation`, `usePoistaOstolaskuMutation`, `useOcrMutation`.
- `services/ocrPalvelu.ts` (API) — `suoritaOcr(buffer, mimetyyppi, tiedostoNimi)`: pdfjs-dist `getTextContent()` for PDFs (no canvas needed), Tesseract.js for JPEG/PNG; regex parsers for Finnish invoice fields (pvm, erapvm, summa, viite, ytunnus, alvProsentti, toimittaja).
- `routes/ostolasku.ts` (API) — full CRUD for tyyppi=7 tositteet; `POST /ostolaskut` accepts multipart (data JSON + tiedosto file) and creates Tosite + S3 upload + Liite in one request; fixes old GET-only route bug.
- `POST /tuonti/ocr` (API) — added to `routes/tuonti.ts`; accepts PDF/JPEG/PNG; 120s timeout; calls `ocrPalvelu.suoritaOcr`.
- npm packages added to `@kitsas/api`: `tesseract.js`, `pdfjs-dist`, `canvas`.

#### Phase 4 components (complete)
- `components/raportit/RaporttiSivu.tsx` — report viewer; dropdown of all report types, date range, clickable account drill-down rows, CSV download button.
- `components/alv/AlvSivu.tsx` — VAT declaration page; quarter selector, VAT breakdown by OmaVero field, save declaration, submit to Verohallinto (placeholder), declaration history.
- `api/raportit.ts` — hooks: `useRaporttiLista`, `useRaportti`.
- `api/alv.ts` — hooks: `useAlvLaskelma`, `useAlvIlmoitukset`, `useTallennaAlvMutation`, `useIlmoitaAlvMutation`.
- `services/raportti.ts` (API) — `raportit.json` DSL engine: parses `L` field account-range notation (`"30..35 S *"`), loads correct tilikartta per book type (yritys/yhdistys/asoy), builds structured report rows with label, saldo, indent level, bold flag.
- `routes/raportit.ts` (API) — list endpoint + DSL-driven report runner; CSV export.
- `routes/alv.ts` (API) — full VAT calculation grouped by `AlvKoodi` + VAT rate, mapped to Finnish OmaVero field numbers (301–320); `POST /alv/:id/ilmoita` placeholder.

### `packages/tilikartat` — `@kitsas/tilikartat`
Static JSON chart-of-accounts data (copied from the Qt app) for `yritys`, `yhdistys`, `asoy`. Contains `tilit.json`, `asetukset.json`, `raportit.json` per organisation type.

## Key conventions

- **Money**: always `bigint` in cents (`sentit`). Use `Euro` class for arithmetic. Never store or compute with floats.
- **Permissions**: checked via `onkoOikeutta(myonnetyt, Oikeus.CONSTANT)` where `myonnetyt` comes from the book-scoped JWT's `oikeudet` field (stored as string, converted with `BigInt()`).
- **DB schema**: tables use PascalCase names (e.g., `"Tosite"`, `"Vienti"`). Drizzle table variables use camelCase (e.g., `tosite`, `vienti`).
- **API errors**: Finnish error messages in `virhe` field, e.g. `{ virhe: "Kirjautuminen vaaditaan" }`.
- The `public` schema holds global tables (`kirjanpito`, `kayttaja`, `kirjanpito_rooli`); all ledger-specific tables live in `book_{uuid}` schemas.
- **Kohdennus id=0** (General/Yleinen) must exist in every book schema. Insert with `OVERRIDING SYSTEM VALUE` because the column is an identity column.
- **Global schema tables** (`kayttaja`, `kirjanpito`, `kirjanpito_rooli`) are not created by Drizzle migrations — they must be provisioned manually on first setup (see README).
