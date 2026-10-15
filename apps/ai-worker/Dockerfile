# Multi-stage production build for AI Worker Microservice
FROM node:20-alpine AS builder

WORKDIR /app

# Install native compilation dependencies for Prisma
RUN apk add --no-cache openssl libc6-compat python3 make g++

# Copy dependency manifests
COPY package*.json ./
COPY apps/ai-worker/package.json ./apps/ai-worker/
COPY libs/core-prisma/package.json ./libs/core-prisma/

# Install dependencies
RUN npm ci

# Copy source files
COPY apps/ai-worker ./apps/ai-worker
COPY libs/core-prisma ./libs/core-prisma
COPY tsconfig.json ./

# Generate Prisma client and compile
RUN npm run db:generate
RUN npm run build --workspace=libs/core-prisma
RUN npm run build --workspace=apps/ai-worker

# ----------------------------------------------------
# Production Runner Image
# ----------------------------------------------------
FROM node:20-alpine AS runner

WORKDIR /app

# Install runtime dependencies
RUN apk add --no-cache openssl libc6-compat curl dumb-init

ENV NODE_ENV=production
ENV PORT=3002

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/libs/core-prisma ./libs/core-prisma
COPY --from=builder /app/apps/ai-worker ./apps/ai-worker

USER node

EXPOSE 3002

# Container Healthcheck
HEALTHCHECK --interval=20s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -f http://localhost:3002/health || exit 1

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "apps/ai-worker/dist/main.js"]
