# syntax=docker/dockerfile:1
# Imagem de produção do Nexus Academic.
# 1) build: instala tudo e compila (frontend + servidor)
# 2) prod-deps: só dependências de produção
# 3) runtime: imagem final enxuta, sem ferramentas de build

FROM node:22-bookworm-slim AS base
RUN corepack enable
WORKDIR /app

FROM base AS build
COPY package.json pnpm-lock.yaml ./
COPY patches ./patches
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM base AS prod-deps
COPY package.json pnpm-lock.yaml ./
COPY patches ./patches
RUN pnpm install --frozen-lockfile --prod

FROM node:22-bookworm-slim AS runtime
# DATABASE_URL: banco no disco persistente montado em /data (Render/Railway).
# TRUST_PROXY=1: atrás do proxy do provedor; necessário para o IP real (rate limit)
# e para o cookie Secure. Use 0 se expuser o contêiner diretamente, sem proxy.
ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_URL=file:/data/nexus.db \
    TRUST_PROXY=1
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/drizzle ./drizzle
COPY package.json ./
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh && mkdir -p /data && chown -R node:node /app /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["docker-entrypoint.sh"]
