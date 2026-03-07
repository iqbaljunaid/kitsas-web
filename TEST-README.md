# Kitsas Web — Test Running Instructions

This document covers how to run the Playwright E2E test suite locally, in Docker,
and in CI. For the full test plan (scope, spec tables, coverage strategy), see
[`TestPlan.md`](./TestPlan.md).

---

## Prerequisites

| Tool | Version | Install |
|---|---|---|
| Node.js | ≥ 22 | [nodejs.org](https://nodejs.org) |
| pnpm | 10.x | `corepack enable && corepack prepare pnpm@10 --activate` |
| Docker + Compose | v2 | [docs.docker.com](https://docs.docker.com/get-docker/) |
| Playwright browsers | bundled | `pnpm --filter @kitsas/e2e exec playwright install` |

Install all workspace dependencies once:

```bash
pnpm install
```

---

## Environment Variables

Create `apps/e2e/.env` (or export in your shell) to override defaults:

```dotenv
# Web app URL — overridden automatically in Docker runs
BASE_URL=http://localhost:5173

# API server URL — used by ApiHelper for test data creation
API_URL=http://localhost:3001

# Credentials for the test user (must exist in the database)
TEST_EMAIL=test@example.com
TEST_PASSWORD=password123

# UUID of the ledger (book) used during tests
TEST_BOOK_ID=11111111-1111-1111-1111-111111111111
```

> **Note**: The defaults above match the seeded values created by `deploy.sh`.
> You do not need to create this file unless you are overriding any of them.

---

## Option A — Local (recommended for development)

### 1. Start backing services

```bash
docker compose up -d postgres minio minio-setup
```

Wait until postgres reports healthy:

```bash
docker compose ps
```

### 2. Install Playwright browsers (first time only)

```bash
pnpm --filter @kitsas/e2e exec playwright install --with-deps chromium
```

### 3. Run all tests

```bash
pnpm --filter @kitsas/e2e test
```

Playwright will automatically start the Vite dev server (`http://localhost:5173`)
and the test run will begin once it responds. Tests are sequential (1 worker)
to avoid DB conflicts across shared state.

Expected output:

```
Running 80 tests using 1 worker

  ✓  01-auth › Login page renders (1.2s)
  ✓  01-auth › Successful login navigates away from login page (2.4s)
  ...
  80 passed (3m 12s)
```

### 4. Other run modes

| Command | Description |
|---|---|
| `pnpm --filter @kitsas/e2e test` | Headless Chromium (default) |
| `pnpm --filter @kitsas/e2e test:headed` | Chromium with browser window visible |
| `pnpm --filter @kitsas/e2e test:ui` | Playwright UI mode (interactive, with timeline) |
| `pnpm --filter @kitsas/e2e test:debug` | Step-by-step debugger (Playwright Inspector) |
| `pnpm --filter @kitsas/e2e test:coverage` | Same as `test` but with Istanbul instrumentation |

### 5. Run a single spec file

```bash
pnpm --filter @kitsas/e2e exec playwright test tests/05-laskutus.spec.ts
```

### 6. Run a single test by name

```bash
pnpm --filter @kitsas/e2e exec playwright test --grep "PDF download"
```

### 7. Run tests for a specific feature tag

Each spec file is numbered; run tests 01–04 only:

```bash
pnpm --filter @kitsas/e2e exec playwright test tests/01 tests/02 tests/03 tests/04
```

---

## Option B — Docker (full-stack, isolated)

This mode builds every service from scratch and runs Playwright inside a container.
It is the closest to a real CI run.

```bash
docker compose \
  -f docker-compose.yml \
  -f docker-compose.e2e.yml \
  up --abort-on-container-exit
```

What happens:

1. `postgres`, `minio`, and `minio-setup` start as in normal deployment.
2. `api` starts and waits for postgres to be healthy.
3. `web-coverage` builds the React SPA with `VITE_COVERAGE=true` (Istanbul instrumentation) and starts nginx.
4. `e2e` waits for `web-coverage` to pass its healthcheck, then runs Playwright.
5. When the `e2e` container exits, compose stops all services. The compose process
   exits with the same exit code as the `e2e` container (0 = all passed, 1 = failures).

Report and coverage outputs are mounted back to the host:

```
apps/e2e/playwright-report/   ← HTML report + JUnit XML + JSON
apps/e2e/.nyc_output/         ← Raw Istanbul coverage shards
```

Stop and remove all containers after a run:

```bash
docker compose -f docker-compose.yml -f docker-compose.e2e.yml down -v
```

---

## Viewing Test Reports

### HTML report (interactive)

```bash
pnpm --filter @kitsas/e2e report
```

Opens `apps/e2e/playwright-report/index.html` in your browser. You can:

- Filter by passed / failed / flaky
- View screenshots captured on failure
- Replay video recorded on retry
- Inspect the Playwright trace timeline

### JUnit XML (for CI)

Path: `apps/e2e/playwright-report/junit.xml`

Consume this in GitHub Actions, Jenkins, or GitLab CI to publish test results as
pipeline annotations.

### JSON results

Path: `apps/e2e/playwright-report/results.json`

Machine-readable raw results. Useful for custom dashboards or post-processing scripts.

---

## Code Coverage

Coverage requires the React app to be built with Istanbul instrumentation.

### Local coverage run

```bash
# 1. Build the web app with instrumentation
VITE_COVERAGE=true pnpm --filter @kitsas/web build

# 2. Serve the instrumented build
pnpm --filter @kitsas/web preview   # runs on :4173 by default

# 3. Run Playwright against the preview build
BASE_URL=http://localhost:4173 pnpm --filter @kitsas/e2e test:coverage

# 4. Merge shards and generate the HTML report
pnpm --filter @kitsas/e2e coverage:report
```

### Open the coverage report

```bash
open coverage/index.html           # macOS
xdg-open coverage/index.html       # Linux
start coverage/index.html          # Windows
```

### Coverage thresholds

Defined in `.nycrc.json` at the repo root:

| Metric | Minimum |
|---|---|
| Branches | 60% |
| Lines | 60% |
| Functions | 60% |
| Statements | 60% |

`nyc report` exits non-zero if any threshold is breached. In Docker the thresholds
are checked as a post-step after the e2e container finishes:

```bash
docker compose -f docker-compose.yml -f docker-compose.e2e.yml up ...
# then, on the host:
pnpm --filter @kitsas/e2e coverage:report
```

---

## Troubleshooting

### "fixtures/auth-state.json not found"

The global setup must run before the test specs. This happens automatically, but if you
interrupted a previous run the file may be stale or absent. Delete it and re-run:

```bash
rm -f apps/e2e/fixtures/auth-state.json
pnpm --filter @kitsas/e2e test
```

### Tests fail with "net::ERR_CONNECTION_REFUSED"

The API or web server is not ready. Check:

```bash
# Are backing services up?
docker compose ps

# Is the API responding?
curl http://localhost:3001/api/v1/health

# Is the web dev server up?
curl http://localhost:5173
```

### "page.goto: Timeout exceeded"

Increase `navigationTimeout` in `apps/e2e/playwright.config.ts`, or check that the
dev server started within the `webServer.timeout` (currently 60 s).

### Tests pass locally but fail in Docker

1. Ensure the `web-coverage` healthcheck passes before `e2e` starts — the current
   config polls every 10 s for up to 6 retries.
2. Check that `TEST_BOOK_ID` points to a ledger that exists in the Docker DB.
   Run `deploy.sh` once to seed the database with the default test book.

### Flaky network timing

Some tests use `waitForLoadState("networkidle")`. If TanStack Query re-fetches
in the background this can cause spurious timeouts. Re-run with retries:

```bash
pnpm --filter @kitsas/e2e exec playwright test --retries=2
```

---

## Adding New Tests

1. **Add a Page Object** in `apps/e2e/pages/` if testing a new page.
2. **Create a spec file** in `apps/e2e/tests/` following the `NN-name.spec.ts` naming convention.
3. **Use the `api` fixture** (from `fixtures/index.ts`) for programmatic test data — never rely on leftover data from a prior test.
4. **Import from `../fixtures/index.js`** (not `@playwright/test` directly) so the custom fixtures are available.

```ts
// Good
import { test, expect } from "../fixtures/index.js";

// Bad — loses `api` and `coverageReporter` fixtures
import { test, expect } from "@playwright/test";
```
