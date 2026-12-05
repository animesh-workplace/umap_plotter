FROM oven/bun:1.2.15-slim AS builder

WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .

ARG NUXT_APP_BASE_URL=/fibroscape/
ARG NUXT_PUBLIC_API_BASE_URL=/fibroscape/api
ENV NUXT_APP_BASE_URL=${NUXT_APP_BASE_URL} \
    NUXT_PUBLIC_API_BASE_URL=${NUXT_PUBLIC_API_BASE_URL} \
    NODE_ENV=production

RUN bun run build

FROM node:22.16.0-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3002 \
    NITRO_HOST=0.0.0.0 \
    NITRO_PORT=3002 \
    NUXT_APP_BASE_URL=/fibroscape/ \
    NUXT_PUBLIC_API_BASE_URL=/fibroscape/api

COPY --from=builder --chown=node:node /app/.output ./.output

USER node

EXPOSE 3002

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:3002/fibroscape/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", ".output/server/index.mjs"]
