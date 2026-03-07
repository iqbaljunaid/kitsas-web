# ── Stage 1: builder ──────────────────────────────────────────────────────────
FROM node:22-alpine AS builder

# argon2 needs a C compiler
RUN apk add --no-cache python3 make g++

# Enable corepack so the right pnpm version is used
RUN corepack enable && corepack prepare pnpm@10.30.3 --activate

WORKDIR /build

# Copy workspace manifests first for better layer caching
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY packages/domain/package.json ./packages/domain/
COPY packages/tilikartat/package.json ./packages/tilikartat/
COPY apps/api/package.json ./apps/api/

# Install all workspace dependencies (including native addons like argon2)
RUN pnpm install --frozen-lockfile

# Copy source
COPY tsconfig.base.json ./
COPY packages/domain/src ./packages/domain/src
COPY packages/domain/tsconfig.json ./packages/domain/
COPY packages/tilikartat ./packages/tilikartat
COPY apps/api/src ./apps/api/src
COPY apps/api/tsconfig.json ./apps/api/
COPY apps/api/drizzle.config.ts ./apps/api/

# Build the API
RUN pnpm --filter @kitsas/api build


# ── Stage 2: runner ───────────────────────────────────────────────────────────
FROM node:22-alpine AS runner

RUN apk add --no-cache tini

WORKDIR /app

# Copy the built output and only production node_modules
COPY --from=builder /build/apps/api/dist ./dist
COPY --from=builder /build/node_modules ./node_modules
COPY --from=builder /build/packages ./packages

# Migration files committed to repo (created by drizzle-kit generate)
COPY apps/api/src/db/migrations ./dist/db/migrations

# Entrypoint: wait for DB → migrate → start server
COPY docker/api-entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

ENV NODE_ENV=production
ENV PORT=3001

EXPOSE 3001

ENTRYPOINT ["/sbin/tini", "--", "/bin/sh", "/entrypoint.sh"]
