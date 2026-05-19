# docker/Dockerfile
FROM node:20-alpine AS base
RUN apk add --no-cache curl
WORKDIR /home/node/app
RUN chown -R node:node /home/node/app

# ─── DEPS STAGE ──────────────────────────────────────────────────────────────
FROM base AS deps
COPY --chown=node:node package*.json ./
RUN npm ci --only=production && npm cache clean --force

# ─── BUILD STAGE ─────────────────────────────────────────────────────────────
FROM base AS build
COPY --chown=node:node package*.json ./
RUN npm ci
COPY --chown=node:node . .
RUN npx prisma generate

# ─── PRODUCTION STAGE ────────────────────────────────────────────────────────
FROM base AS production
ENV NODE_ENV=production

COPY --chown=node:node --from=deps /home/node/app/node_modules ./node_modules
COPY --chown=node:node --from=build /home/node/app/node_modules/.prisma ./node_modules/.prisma
COPY --chown=node:node . .

RUN mkdir -p logs && chown -R node:node logs

USER node

EXPOSE 3000

CMD ["sh", "-c", "npx prisma migrate deploy && node src/server.js"]
