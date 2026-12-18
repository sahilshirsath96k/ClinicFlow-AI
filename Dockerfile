# Stage 1: Build
FROM oven/bun:1.4.5-alpine AS builder

WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .
RUN bun run build


# Stage 2: Production
FROM oven/bun:1.4.5-alpine AS production

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

RUN addgroup -S appgroup \
    && adduser -S appuser -G appgroup

COPY package.json bun.lock ./
RUN bun install --production --frozen-lockfile

COPY --from=builder --chown=appuser:appgroup /app/dist ./dist

# Required by PostgreSQL migration code
COPY --from=builder --chown=appuser:appgroup \
    /app/src/db/schema.sql ./src/db/schema.sql

USER appuser

EXPOSE 3000

# Check actual backend and database health
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD ["bun", "-e", "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]

CMD ["bun", "dist/server.js"]
