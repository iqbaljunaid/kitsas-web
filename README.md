# Kitsas Web

A web-based Finnish bookkeeping application — full rewrite of the [Kitsas](https://kitsas.fi) Qt desktop app as a Node.js/React progressive web application.

Supports companies (yritys), associations (yhdistys), and housing companies (asoy). Code identifiers and domain language remain in Finnish; the UI is displayed in English by default (fi/sv/en supported).

---

## Requirements

### Docker deployment (recommended)

| Tool | Minimum version |
|---|---|
| Docker | 23+ (with Compose plugin) |
| `openssl` | any |
| `curl` | any |

### Local development

| Tool | Minimum version |
|---|---|
| Node.js | 22.x |
| pnpm | 10.x |
| PostgreSQL | 16 |
| MinIO / S3-compatible store | any recent |

---

## Quick start — Docker (one command)

```bash
git clone <repo-url> kitsas-web
cd kitsas-web
./deploy.sh --seed
```

`deploy.sh` handles everything automatically: secret generation, image builds, service start, global schema provisioning, and admin user creation. It is fully **idempotent** — safe to re-run.

### deploy.sh flags

| Flag | Effect |
|---|---|
| _(none)_ | Deploy / update idempotently |
| `--clean` | Rebuild all images from scratch (`--no-cache`) |
| `--dev` | Hot-reload mode: `tsx watch` API + Vite HMR frontend |
| `--seed` | Create test book `11111111-1111-1111-1111-111111111111` (Testiyritys Oy) |
| `--help` | Show usage |

### Admin credentials

The script generates a random password on first run and prints it in the summary. Override with environment variables before running:

```bash
ADMIN_EMAIL=myname@example.com ADMIN_PASSWORD=secret ./deploy.sh
```

### Useful commands after deploy

```bash
docker compose logs -f          # stream all logs
docker compose logs -f api      # API logs only
docker compose restart api      # restart after a config change
docker compose down             # stop all services (keeps volumes)
docker compose down -v          # stop and wipe all data
```

---

## Quick start — local development

### 1. Clone and install

```bash
git clone <repo-url> kitsas-web
cd kitsas-web
pnpm install
```

### 2. Start PostgreSQL and MinIO

```bash
# Both services with Docker Compose (recommended)
docker compose up -d postgres minio minio-setup
```

### 3. Configure environment

Create `apps/api/.env`:

```env
DATABASE_URL=postgresql://kitsas:kitsas@localhost:5432/kitsas
JWT_SECRET=change-this-in-production-min-32-chars
COOKIE_SECRET=change-this-in-production-min-32-chars
S3_ENDPOINT=http://localhost:9000
S3_REGION=auto
S3_ACCESS_KEY=minioadmin
S3_SECRET_KEY=minioadmin
S3_BUCKET=kitsas-liitteet
ALLOWED_ORIGINS=http://localhost:5173
NODE_ENV=development
PORT=3001
```

### 4. Provision global schema tables

After the first install, create the global tables that Drizzle migrations do not manage automatically:

```sql
-- Connect to the kitsas database and run:
CREATE TABLE IF NOT EXISTS public.kayttaja (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  salasana_hash TEXT NOT NULL,
  nimi          TEXT
);

CREATE TABLE IF NOT EXISTS public.kirjanpito (
  id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nimi   TEXT NOT NULL,
  tyyppi TEXT NOT NULL DEFAULT 'yritys'
);

CREATE TABLE IF NOT EXISTS public.kirjanpito_rooli (
  kirjanpito UUID    NOT NULL REFERENCES public.kirjanpito(id),
  kayttaja   INTEGER NOT NULL REFERENCES public.kayttaja(id),
  oikeudet   TEXT    NOT NULL DEFAULT '0',
  PRIMARY KEY (kirjanpito, kayttaja)
);
```

### 5. Run database migrations

```bash
pnpm --filter @kitsas/api db:migrate
```

### 6. Start development servers

```bash
# Start everything (API + web frontend) in parallel
pnpm dev
```

Or start individually:

```bash
# API — http://localhost:3001
pnpm --filter @kitsas/api dev

# Web — http://localhost:5173
pnpm --filter @kitsas/web dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Project structure

```
kitsas-web/
├── apps/
│   ├── api/                  # Fastify 5 REST backend
│   │   └── src/
│   │       ├── routes/       # REST route handlers
│   │       ├── services/     # Business logic (raportti DSL, viitenumero, FinVoice)
│   │       ├── db/
│   │       │   ├── schema.ts # Drizzle PostgreSQL schema (18 tables)
│   │       │   └── client.ts # Database connection
│   │       ├── auth/         # JWT + permission middleware
│   │       └── plugins/
│   │           └── multiTenant.ts  # Per-request SET search_path
│   │
│   └── web/                  # React 19 frontend
│       └── src/
│           ├── App.tsx        # Root router (react-router-dom)
│           ├── components/
│           │   ├── kirjaus/   # Bookkeeping entry editor
│           │   │   ├── KirjausSivu.tsx     # Main editor (voucher type, entries, attachments)
│           │   │   ├── TositeOtsikko.tsx   # Date/heading/series inputs
│           │   │   ├── ViennitTaulukko.tsx # Entry lines (account, VAT, allocation)
│           │   │   └── LiitteetPaneeli.tsx # Attachment upload/download/delete
│           │   ├── selaus/    # Voucher browser (TanStack Table, 4 tabs, filters)
│           │   ├── kierto/    # Approval workflow (KiertoSivu)
│           │   ├── laskutus/  # Sales invoicing (Phase 3)
│           │   │   ├── LaskutusSivu.tsx    # Invoice list (3 tabs, send, FinVoice download)
│           │   │   └── LaskuLomake.tsx     # Invoice form (customer, lines, VAT, totals)
│           │   ├── raportit/  # Financial reports (Phase 4)
│           │   │   └── RaporttiSivu.tsx    # DSL-driven report viewer + CSV export
│           │   ├── alv/       # VAT declarations (Phase 4)
│           │   │   └── AlvSivu.tsx         # VAT calculation, save, Verohallinto submit
│           │   └── shared/    # Auth pages, app shell, navigation
│           ├── stores/        # Zustand state (auth, kirjaus, kieli)
│           ├── api/           # TanStack Query hooks
│           │   ├── client.ts  # Fetch wrapper (+ uploadFile for multipart)
│           │   ├── tositteet.ts
│           │   ├── liitteet.ts  # Attachment hooks (upload, delete, presigned URL)
│           │   ├── laskutus.ts  # Invoice hooks (Phase 3)
│           │   ├── raportit.ts  # Report hooks (Phase 4)
│           │   └── alv.ts       # VAT declaration hooks (Phase 4)
│           └── i18n/          # tulkki.json (fi/sv/en translations)
│
└── packages/
    ├── domain/               # Shared TypeScript types + pure logic
    │   └── src/
    │       ├── euro.ts        # BigInt monetary arithmetic (no floats)
    │       ├── tosite.ts      # Tosite states, error bitmask
    │       ├── permissions.ts # 25-bit oikeus bitmask constants
    │       ├── alvKoodi.ts    # VAT type codes
    │       └── validators.ts  # IBAN, viite, Y-tunnus (Zod)
    │
    └── tilikartat/           # Chart-of-accounts JSON (reused from Qt app)
        ├── yritys/           # Company (tulos/tase accounts)
        ├── yhdistys/         # Association
        └── asoy/             # Housing company
```

---

## API

Base URL: `http://localhost:3001/api/v1`

### Authentication

```
POST /api/v1/auth/token          Login → access token (15 min) + refresh cookie (7 d)
POST /api/v1/auth/refresh        Renew access token using httpOnly refresh cookie
POST /api/v1/auth/logout         Clear refresh cookie

GET  /api/v1/books               List books for authenticated user
POST /api/v1/books/:id/access    Exchange global token for book-scoped token with oikeudet bitmask
```

All subsequent requests use the book-scoped token and target `/api/v1/books/:bookId/...`.

### Resources

| Route | Methods | Description |
|---|---|---|
| `/books/:id/init` | GET | All base data (tilit, tilikaudet, asetukset, kohdennus) |
| `/books/:id/tositteet` | GET, POST, PUT, PATCH, DELETE | Vouchers/documents |
| `/books/:id/viennit` | GET | Accounting entry lines |
| `/books/:id/saldot` | GET | Account balances by date range |
| `/books/:id/kumppanit` | GET, POST, PUT | Partners (customers/suppliers) |
| `/books/:id/asiakkaat` | GET | Customers (subset of kumppanit) |
| `/books/:id/toimittajat` | GET | Suppliers (subset of kumppanit) |
| `/books/:id/tilit` | GET, PUT | Chart of accounts |
| `/books/:id/tilikaudet` | GET, POST, PUT | Fiscal years |
| `/books/:id/asetukset` | GET, PUT, DELETE | Settings |
| `/books/:id/kohdennus` | GET, POST, PUT, DELETE | Cost centres / projects |
| `/books/:id/tuotteet` | GET, POST, PUT, DELETE | Product catalogue |
| `/books/:id/ryhmat` | GET, POST, DELETE | Partner groups |
| `/books/:id/budjetti/:tilikausi` | GET, PUT | Budget |
| `/books/:id/era` | GET | Open ledger entries |
| `/books/:id/myyntilasku` | GET | Sales invoices |
| `/books/:id/ostolasku` | GET | Purchase invoices |
| `/books/:id/alv` | GET, POST | VAT declarations |
| `/books/:id/alv/laskelma` | GET | VAT calculation (not saved) |
| `/books/:id/vakioviite` | GET, POST, DELETE | Standing reference numbers |
| `/books/:id/tositteet/:id/liitteet` | GET, POST | Attachments (S3 upload) |
| `/books/:id/liitteet/:id/url` | GET | 15-minute presigned download URL |
| `/books/:id/myyntilasku` | GET, POST | Sales invoices |
| `/books/:id/myyntilasku/:id` | GET, PUT, PATCH | Single invoice + lines |
| `/books/:id/myyntilasku/:id/finvoice` | GET | FinVoice 3.0 XML download |
| `/books/:id/myyntilasku/:id/laheta` | POST | Send invoice (email placeholder) |
| `/books/:id/myyntilasku/viite/:pohja` | GET | Compute Finnish reference number |
| `/books/:id/raportit` | GET | List available report types |
| `/books/:id/raportit/:tyyppi` | GET | Run DSL report (json/csv) |
| `/books/:id/alv` | GET, POST | VAT declarations |
| `/books/:id/alv/laskelma` | GET | Calculate VAT amounts by OmaVero field |
| `/books/:id/alv/:id/ilmoita` | POST | Submit to Verohallinto (placeholder) |
| `/books/:id/tuonti/pdf` | POST | PDF invoice import (Phase 5) |

### Query parameters (tositteet)

| Parameter | Description |
|---|---|
| `luonnos` | Draft vouchers |
| `saapuneet` | Received (in approval workflow, tila 20–49) |
| `malli` | Templates |
| `poistetut` | Deleted |
| `kaikki` | All vouchers (tila >= MALLIPOHJA) |
| _(none)_ | Posted to ledger (default) |
| `alkupvm` / `loppupvm` | Date range (ISO: `2024-01-01`) |
| `kumppani` | Filter by partner ID |
| `tyyppi` | Filter by voucher type (1–9) |
| `jarjestys` | Sort order (`pvm`, `tosite`, `tyyppi,tosite`) |

---

## Multi-tenancy

Each bookkeeping ledger lives in its own PostgreSQL schema (`book_{uuid}` with hyphens replaced by underscores). The `multiTenant` Fastify plugin sets `SET search_path = book_{id}, public` on every authenticated request, ensuring complete data isolation at the database level.

**Provisioning a new ledger** (run once per organisation):

```sql
-- Replace {uuid} with the book's UUID (no hyphens)
CREATE SCHEMA book_{uuid};

-- Insert base data: initial Kohdennus row (id=0 is required, must use OVERRIDING SYSTEM VALUE)
SET search_path = book_{uuid};
INSERT INTO "Kohdennus" (id, tyyppi, json) OVERRIDING SYSTEM VALUE
VALUES (0, 0, '{"nimi":{"fi":"Yleinen","sv":"Allmän","en":"General"}}');

-- Insert Verohallinto as default kumppani
INSERT INTO "Kumppani" (nimi, alvtunnus, json) VALUES
('Verohallinto','FI02454583','{"osoite":"PL 325","postinumero":"00510","kaupunki":"VERO"}');

-- Register book in public schema
INSERT INTO public.kirjanpito (id, nimi, tyyppi) VALUES ('{uuid}', 'Yritys Oy', 'yritys');
INSERT INTO public.kirjanpito_rooli (kirjanpito, kayttaja, oikeudet)
VALUES ('{uuid}', {user_id}, '111111111111001111111111111'); -- KIRJANPITAJA
```

**Note**: The `Kohdennus` table has an identity column for `id`. Row `id=0` (General/Yleinen) is required and must be inserted with `OVERRIDING SYSTEM VALUE` to bypass the sequence.

---

## Running tests

```bash
# All unit tests
pnpm test

# Domain package only (Euro, IBAN, viite, Y-tunnus)
pnpm --filter @kitsas/domain test

# Type checking
pnpm typecheck
```

---

## Building for production

```bash
pnpm build
```

Outputs:
- `apps/api/dist/` — compiled Node.js API
- `apps/web/dist/` — static React bundle (serve with nginx or Caddy)

### Environment variables (production)

```env
NODE_ENV=production
DATABASE_URL=postgresql://user:pass@host:5432/kitsas
JWT_SECRET=<random 64-char string>
COOKIE_SECRET=<random 64-char string>
S3_ENDPOINT=https://s3.amazonaws.com   # or MinIO URL
S3_REGION=eu-north-1
S3_ACCESS_KEY=<key>
S3_SECRET_KEY=<secret>
S3_BUCKET=kitsas-liitteet
ALLOWED_ORIGINS=https://yourdomain.fi
PORT=3001
```

### Running the built API

```bash
node apps/api/dist/index.js
```

---

## Development status

| Phase | Features | Status |
|---|---|---|
| **Phase 1** | Foundation: monorepo, domain types, DB schema, 23 API routes, auth, React shell | **Complete** |
| **Phase 2** | Kirjaus editor (account names, VAT, allocation), SelausSivu (TanStack Table, 4 tabs, filters), LiitteetPaneeli (S3 attachments), KiertoSivu (approval workflow) | **Complete** |
| **Phase 3** | Laskutus: sales invoices (CRUD, line items, FinVoice 3.0 XML, email send placeholder), Finnish reference number generation | **Complete** |
| **Phase 4** | Reports (raportit.json DSL engine, P&L, balance sheet, CSV export), ALV declarations (VAT breakdown by OmaVero field, save + Verohallinto submit placeholder) | **Complete** |
| **Phase 5** | Arkistoija (ZIP archive download), TITO/CSV bank statement parser, PDF invoice import heuristics | **Complete** |
| **Phase 6** | MaaritySivu: company info, tilikartta, tilikaudet management, tilinpäätös wizard, .kitsas SQLite import | **Complete** |
| **Phase 7** | Tilinpäätös closing wizard: laskelma (P&L + balance summary), suljeTilit (account 2251 closing entry), lock/unlock fiscal year | **Complete** |
| **Phase 8** | PDF generation: Finnish invoice PDF (TILISIIRTO slip + Code128 barcode), accounting report PDF (pdfkit) | **Complete** |
| **Phase 9** | `.kitsas` SQLite → PostgreSQL migration: better-sqlite3, S3 file upload, schema provisioning, OVERRIDING SYSTEM VALUE identity reset | **Complete** |
| **Deployment** | One-shot `deploy.sh`: secret generation, image build, global schema, admin user, seed book | **Complete** |

---

## Shared assets from Qt desktop app

The following files are copied directly from the Qt repository and used unchanged:

| Source | Destination | Used for |
|---|---|---|
| `kitsas/tilikartat/*/tilit.json` | `packages/tilikartat/` | Default chart of accounts |
| `kitsas/tilikartat/*/asetukset.json` | `packages/tilikartat/` | Default organisation settings |
| `kitsas/tilikartat/*/raportit.json` | `packages/tilikartat/` | Report DSL (Phase 4) |
| `kitsas/tr/tulkki.json` | `apps/web/src/i18n/` | fi/sv/en UI translations |

---

## License

GPL-3.0 — same as the original Kitsas desktop application.
