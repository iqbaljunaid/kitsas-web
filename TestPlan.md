# Kitsas Web — E2E Test Plan

## 1. Overview

This document describes the end-to-end (E2E) test strategy for the Kitsas Web application — a Finnish
double-entry bookkeeping SPA (React 19 / Fastify 5) running as a pnpm + Turborepo monorepo.

The tests live in `apps/e2e/` and are executed by **Playwright**. They exercise the full vertical slice:
browser → React SPA → Fastify API → PostgreSQL 16.

---

## 2. Scope

| Area | Covered | Notes |
|---|---|---|
| Authentication (login / logout / session restore) | Yes | spec 01 |
| Book selection | Yes | spec 02 |
| Journal entry editor (KirjausSivu) | Yes | spec 03 |
| Voucher browser (SelausSivu) | Yes | spec 04 |
| Sales invoices (LaskutusSivu + LaskuLomake) | Yes | spec 05 |
| Approval workflow (KiertoSivu) | Yes | spec 06 |
| VAT declarations (AlvSivu) | Yes | spec 07 |
| Report viewer (RaporttiSivu) | Yes | spec 08 |
| Archive / year lock (ArkistoSivu) | Yes | spec 09 |
| Settings / fiscal-year closing (MaaritySivu) | Yes | spec 10 |
| Partners CRUD (KumppaniSivu) | Yes | spec 11 |
| Products CRUD (TuotteetSivu) | Yes | spec 12 |
| Admin panel — users + ledgers (AdminSivu) | Yes | spec 13 |
| Unit tests (domain logic) | Out of scope | covered by Vitest in `packages/domain` |
| API-level contract tests | Out of scope | manual / Postman |

---

## 3. Test Environment

### 3.1 Local development

```bash
# 1. Start backing services
docker compose up -d postgres minio minio-setup

# 2. Start API + web dev servers
pnpm dev

# 3. Run Playwright (headed for debugging, headless by default)
pnpm --filter @kitsas/e2e test
pnpm --filter @kitsas/e2e test --headed   # interactive
pnpm --filter @kitsas/e2e test --ui        # Playwright UI mode
```

### 3.2 Docker (full stack)

```bash
# Build and run the entire stack + E2E runner in Docker
docker compose -f docker-compose.yml -f docker-compose.e2e.yml \
  up --abort-on-container-exit
```

The `e2e` container runs against `web-coverage` (the React app built with `VITE_COVERAGE=true`
for Istanbul instrumentation) and the standard `api` container.

Reports are mounted to the host at:

| Path | Content |
|---|---|
| `apps/e2e/playwright-report/` | Interactive HTML report |
| `apps/e2e/results/results.xml` | JUnit XML (CI) |
| `apps/e2e/results/results.json` | Raw JSON results |
| `coverage/` | Istanbul HTML + LCOV coverage (after `pnpm coverage:report`) |

---

## 4. Credentials & Test Data

| Variable | Default | Purpose |
|---|---|---|
| `TEST_EMAIL` | `test@example.com` | Login credentials |
| `TEST_PASSWORD` | `password123` | Login credentials |
| `TEST_BOOK_ID` | `11111111-1111-1111-1111-111111111111` | Fixed test ledger UUID |
| `BASE_URL` | `http://localhost:5173` | Web app base URL |
| `API_URL` | `http://localhost:3001` | Fastify API base URL |

Override via environment variables or a `.env` file in `apps/e2e/`.

---

## 5. Architecture

```
apps/e2e/
├── playwright.config.ts          # Browser projects, reporters, webServer
├── global.setup.ts               # One-time UI login → saves storageState
├── fixtures/
│   └── index.ts                  # Custom fixtures: `api` helper + coverage harvest
├── helpers/
│   ├── api.ts                    # ApiHelper: programmatic data creation/cleanup
│   └── coverage.ts               # Istanbul window.__coverage__ → .nyc_output/
├── pages/                        # Page Object Models (14 classes)
│   ├── LoginPage.ts
│   ├── AppPage.ts
│   ├── AloitusSivu.ts
│   ├── KirjausSivu.ts
│   ├── SelausSivu.ts
│   ├── LaskutusSivu.ts
│   ├── LaskuLomake.ts
│   ├── KiertoSivu.ts
│   ├── AlvSivu.ts
│   ├── RaporttiSivu.ts
│   ├── ArkistoSivu.ts
│   ├── MaaritySivu.ts
│   ├── KumppaniSivu.ts
│   ├── TuotteetSivu.ts
│   └── AdminSivu.ts
└── tests/                        # 13 spec files
    ├── 01-auth.spec.ts
    ├── 02-book-selection.spec.ts
    ├── 03-kirjaus.spec.ts
    ├── 04-selaus.spec.ts
    ├── 05-laskutus.spec.ts
    ├── 06-kierto.spec.ts
    ├── 07-alv.spec.ts
    ├── 08-raportti.spec.ts
    ├── 09-arkisto.spec.ts
    ├── 10-maaritys.spec.ts
    ├── 11-kumppanit.spec.ts
    ├── 12-tuotteet.spec.ts
    └── 13-admin.spec.ts
```

### Session management

Playwright's `storageState` mechanism captures the httpOnly refresh cookie set by
`POST /auth/token`. `global.setup.ts` performs a single UI login, selects a book,
and writes the cookie + localStorage snapshot to `fixtures/auth-state.json`.
All spec files (except 01-auth and 13-admin's unauthenticated test) reuse this
session, eliminating repeated login overhead.

### Test isolation

The `api` fixture (from `fixtures/index.ts`) wraps an `ApiHelper` instance that:
1. Authenticates against the API on first use (`init()`).
2. Tracks all resource IDs created during a test.
3. Runs `cleanup()` automatically in fixture teardown, deleting created resources.

This ensures tests do not pollute each other's state, even when run in parallel.

---

## 6. Test Specifications

### 01 — Authentication

| # | Test | Assertion |
|---|---|---|
| 1 | Login page renders | Email/password fields + Sign in button visible |
| 2 | Successful login | Navigates away from `/kirjaudu` |
| 3 | Wrong password | Error message visible |
| 4 | Empty email | Validation error or submit blocked |
| 5 | Short password | Validation error |
| 6 | Logout | Redirected to `/kirjaudu` |

### 02 — Book Selection

| # | Test | Assertion |
|---|---|---|
| 1 | Book list appears | ≥1 listitem |
| 2 | Clicking a book | Navigates to `/kirjaus`, `/selaus`, or `/raportti` |
| 3 | Sidebar visible | After book selection, nav + "Journal entry" visible |
| 4 | Unauthenticated `/` | Redirects to `/kirjaudu` |

### 03 — Journal Entry

| # | Test | Assertion |
|---|---|---|
| 1 | Sidebar navigation | Click "Journal entry" → `/kirjaus` |
| 2 | Form loads | Date input visible, default = today |
| 3 | Type selector | Combobox visible |
| 4 | Entry table headers | "Account" or "Tili" visible |
| 5 | Existing voucher via URL | `/kirjaus/:id` shows voucher description |
| 6 | Back navigation | Click "Browse" → `/selaus` |
| 7 | Nonexistent ID | URL still contains "kirjaus" (no crash) |

### 04 — Voucher Browser

| # | Test | Assertion |
|---|---|---|
| 1 | Table loads | `<table>` visible |
| 2 | Tabs clickable | ≥2 tabs, all clickable without error |
| 3 | Column headers | "Date" or "Pvm" visible |
| 4 | Row click | Navigates to `/kirjaus/:id` |
| 5 | Sidebar active state | "Browse" link visible in nav |

### 05 — Sales Invoices

| # | Test | Assertion |
|---|---|---|
| 1 | List loads | Table or "Invoice" text visible; ≥2 tabs |
| 2 | New button | Navigates to `/laskutus/uusi` |
| 3 | Form fields | Date, due date, Add row, Save, Draft buttons visible |
| 4 | Invoice lines section | "Invoice lines", "Description", "Qty" visible |
| 5 | Draft creation | After save, URL changes from `/laskutus/uusi` |
| 6 | Open via URL | `/laskutus/:id` shows invoice description |
| 7 | PDF download | `suggestedFilename` matches `*.pdf` |
| 8 | FinVoice XML download | `suggestedFilename` matches `*.xml` |

### 06 — Approval Workflow

| # | Test | Assertion |
|---|---|---|
| 1 | Page loads | URL = `/kierto` |
| 2 | Status sections | "Received/Saapunut" or "Approved/Hyväksytty" visible |
| 3 | Received voucher | Created voucher (tila=20) appears in workflow page |
| 4 | Check action | After click, "Checked/Tarkastettu" section visible |
| 5 | View action | Opens `/kirjaus/:id` |

### 07 — VAT Declarations

| # | Test | Assertion |
|---|---|---|
| 1 | Page loads | URL = `/alv` |
| 2 | Period selector | Date input or Calculate button visible |
| 3 | Breakdown appears | VAT table or "%" text visible after calculate |
| 4 | Save button | Present after calculation |
| 5 | History section | History heading or table visible |
| 6 | Sidebar active | "VAT" link visible in nav |

### 08 — Report Viewer

| # | Test | Assertion |
|---|---|---|
| 1 | Page loads | URL = `/raportti` |
| 2 | Type selector | Combobox visible |
| 3 | Date inputs | ≥1 date input visible |
| 4 | Run report | Page remains on `/raportti` |
| 5 | CSV download | `suggestedFilename` matches `*.csv` |
| 6 | PDF download | `suggestedFilename` matches `*.pdf` |
| 7 | Sidebar active | "Reports" link visible in nav |

### 09 — Archive

| # | Test | Assertion |
|---|---|---|
| 1 | Page loads | URL = `/arkisto` |
| 2 | Fiscal year list | Table, list, or year label visible |
| 3 | Download button present | Button with Download/Archive label |
| 4 | ZIP download | `suggestedFilename` matches `*.zip` or `*.kitsas` |
| 5 | Lock/unlock buttons | Button with Lock/Unlock label |
| 6 | Sidebar active | "Archive" link visible in nav |

### 10 — Settings

| # | Test | Assertion |
|---|---|---|
| 1 | Page loads | URL = `/maaritys` |
| 2 | Tabs present | ≥3 tabs |
| 3 | Company info tab | Name/VAT fields visible |
| 4 | Chart tab | Table or 4-digit account numbers visible |
| 5 | Fiscal years tab | Year labels visible |
| 6 | Closing tab | Close/Finish button or heading visible |
| 7 | Import tab | File input or `.kitsas` label visible |
| 8 | Sidebar active | "Settings" link visible in nav |

### 11 — Partners

| # | Test | Assertion |
|---|---|---|
| 1 | Page loads | URL = `/kumppanit` |
| 2 | Tabs | Customer and/or Supplier tab visible |
| 3 | New button | Visible |
| 4 | New button click | Dialog or form opens |
| 5 | API-created partner | Name appears in list |
| 6 | Search | Filters list by partner name |
| 7 | Table columns | Name column header visible |

### 12 — Products

| # | Test | Assertion |
|---|---|---|
| 1 | Page loads | URL = `/tuotteet` |
| 2 | List present | Table, list, or empty state |
| 3 | New button | Visible |
| 4 | New button click | Dialog or form opens |
| 5 | API-created product | Name appears in list |
| 6 | Price / VAT columns | Column headers visible |
| 7 | Sidebar active | "Products" link visible in nav |

### 13 — Admin Panel

| # | Test | Assertion |
|---|---|---|
| 1 | Admin user reaches `/admin` | URL = `/admin` |
| 2 | Users tab | Table or email addresses visible |
| 3 | Books tab | Table or list visible |
| 4 | New user button | Opens form/dialog with Email field |
| 5 | Admin nav active | "Admin" link visible |
| 6 | Home link | Navigates to book-level page |
| 7 | Unauthenticated `/admin` | Redirected to `/kirjaudu` |

---

## 7. Code Coverage

Coverage is collected via **Istanbul** (`vite-plugin-istanbul`) injected into the React bundle
when `VITE_COVERAGE=true`. The Playwright fixture `coverageReporter` harvests
`window.__coverage__` after each test and writes per-test JSON shards to
`apps/e2e/.nyc_output/`.

After a test run, merge and render the report:

```bash
pnpm --filter @kitsas/e2e coverage:report
# or
npx nyc report --reporter=html --reporter=text --reporter=lcov
```

The HTML report is generated in `coverage/index.html`.

Thresholds (configured in `.nycrc.json`):

| Metric | Minimum |
|---|---|
| Branches | 60% |
| Lines | 60% |
| Functions | 60% |
| Statements | 60% |

---

## 8. Reports

Playwright produces four report formats simultaneously:

| Reporter | Output | Usage |
|---|---|---|
| `list` | stdout | Real-time console feedback |
| `html` | `apps/e2e/playwright-report/index.html` | Interactive browser-based report |
| `junit` | `apps/e2e/results/results.xml` | CI integration (GitHub Actions, Jenkins) |
| `json` | `apps/e2e/results/results.json` | Machine-readable raw results |

Open the HTML report after a local run:

```bash
pnpm --filter @kitsas/e2e exec playwright show-report
```

---

## 9. CI Integration (GitHub Actions example)

```yaml
- name: Run E2E tests
  run: |
    docker compose -f docker-compose.yml -f docker-compose.e2e.yml \
      up --abort-on-container-exit --exit-code-from e2e
  env:
    TEST_EMAIL: ${{ secrets.TEST_EMAIL }}
    TEST_PASSWORD: ${{ secrets.TEST_PASSWORD }}

- name: Upload Playwright HTML report
  uses: actions/upload-artifact@v4
  if: always()
  with:
    name: playwright-report
    path: apps/e2e/playwright-report/

- name: Upload coverage
  uses: actions/upload-artifact@v4
  if: always()
  with:
    name: coverage-report
    path: coverage/
```

---

## 10. Known Limitations

- **Flaky timing**: Tests use `waitForLoadState("networkidle")` aggressively. If the dev
  server is slow, increase `timeout` in `playwright.config.ts`.
- **Auth state expiry**: The global JWT (15 min) may expire during a long run. The app's
  auto-refresh (via httpOnly cookie) handles this transparently.
- **Coverage gaps**: Admin-only flows and fiscal-year closing require specific DB state that
  is not fully seeded — coverage for those paths will be low.
- **Finnish/Swedish labels**: Tests use bilingual regex (`/Received|Saapunut/i`) to tolerate
  both the default English UI and any language overrides.
