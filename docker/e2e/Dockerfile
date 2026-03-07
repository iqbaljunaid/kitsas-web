# ── Playwright E2E test runner ────────────────────────────────────────────────
# Uses Microsoft's official Playwright image which bundles browser binaries.
# Build context is the repo root so pnpm workspace structure is available.
FROM mcr.microsoft.com/playwright:v1.51.1-noble AS e2e

RUN corepack enable && corepack prepare pnpm@10.30.3 --activate

WORKDIR /app

# ── Install dependencies ──────────────────────────────────────────────────────
# Copy workspace manifests first for layer caching
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY packages/domain/package.json ./packages/domain/
COPY packages/tilikartat/package.json ./packages/tilikartat/
COPY apps/e2e/package.json ./apps/e2e/

RUN pnpm install --frozen-lockfile

# ── Copy source ───────────────────────────────────────────────────────────────
COPY tsconfig.base.json ./
COPY packages/domain/src ./packages/domain/src
COPY packages/domain/tsconfig.json ./packages/domain/
COPY packages/tilikartat ./packages/tilikartat
COPY apps/e2e ./apps/e2e

# ── Working dir for test execution ───────────────────────────────────────────
WORKDIR /app/apps/e2e

# Default: run all tests (overridden via docker-compose command)
CMD ["pnpm", "exec", "playwright", "test", "--reporter=list,html,junit,json"]
