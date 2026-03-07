# ── Stage 1: builder ──────────────────────────────────────────────────────────
FROM node:22-alpine AS builder

RUN corepack enable && corepack prepare pnpm@10.30.3 --activate

WORKDIR /build

# Workspace manifests
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY packages/domain/package.json ./packages/domain/
COPY packages/tilikartat/package.json ./packages/tilikartat/
COPY apps/web/package.json ./apps/web/

RUN pnpm install --frozen-lockfile

# Source
COPY tsconfig.base.json ./
COPY packages/domain/src ./packages/domain/src
COPY packages/domain/tsconfig.json ./packages/domain/
COPY packages/tilikartat ./packages/tilikartat
COPY apps/web ./apps/web

# VITE_API_URL is baked into the bundle at build time.
# Leave empty so the Vite dev proxy config is not used — nginx handles /api.
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL

RUN pnpm --filter @kitsas/web build


# ── Stage 2: nginx ────────────────────────────────────────────────────────────
FROM nginx:1.27-alpine AS runner

# Remove default config
RUN rm /etc/nginx/conf.d/default.conf

COPY apps/web/docker/nginx.conf /etc/nginx/conf.d/kitsas.conf

COPY --from=builder /build/apps/web/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
