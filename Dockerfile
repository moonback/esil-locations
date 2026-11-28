# syntax=docker/dockerfile:1
# Image de production ESIL Locations (Next.js + Prisma). Les médias sont stockés dans /app/storage (volume).

FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

FROM base AS deps
COPY package.json package-lock.json .npmrc prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci

FROM deps AS build
COPY . .
ARG NEXT_PUBLIC_SITE_URL=https://www.esil-locations.com
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
RUN npm run build && npm prune --omit=dev

FROM base AS runner
ENV NODE_ENV=production PORT=3000 UPLOAD_DIR=/app/storage/uploads
RUN useradd --system --uid 1001 --home /app esil
COPY --from=build --chown=esil:esil /app ./
RUN mkdir -p /app/storage/uploads /app/storage/imports && chown -R esil:esil /app/storage
USER esil
EXPOSE 3000
VOLUME ["/app/storage"]
# Applique les migrations puis démarre le serveur.
CMD ["sh", "-c", "npx prisma migrate deploy && npx next start -p ${PORT}"]
