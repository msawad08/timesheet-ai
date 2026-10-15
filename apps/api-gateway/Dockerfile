# Multi-stage production build for API Gateway
FROM node:20-alpine AS builder

WORKDIR /app

# Install native compilation dependencies for bcrypt and Prisma
RUN apk add --no-cache openssl libc6-compat python3 make g++

# Copy dependency manifests
COPY package*.json ./
COPY apps/api-gateway/package.json ./apps/api-gateway/
COPY libs/core-prisma/package.json ./libs/core-prisma/
COPY libs/shared-dto/package.json ./libs/shared-dto/
COPY libs/security-casl/package.json ./libs/security-casl/

# Install all monorepo dependencies
RUN npm ci

# Copy source code and build configs
COPY apps/api-gateway ./apps/api-gateway
COPY libs/core-prisma ./libs/core-prisma
COPY libs/shared-dto ./libs/shared-dto
COPY libs/security-casl ./libs/security-casl
COPY tsconfig.json ./

# Generate Prisma client and compile TypeScript libraries and Gateway
RUN npm run db:generate
RUN npm run build:libs
RUN npm run build:gateway

# ----------------------------------------------------
# Production Runner Image
# ----------------------------------------------------
FROM node:20-alpine AS runner

WORKDIR /app

# Install runtime dependencies: OpenSSL (Prisma), curl (Healthcheck), dumb-init (PID 1 signals)
RUN apk add --no-cache openssl libc6-compat curl dumb-init

ENV NODE_ENV=production
ENV PORT=3001

# Copy node_modules and built packages from builder
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/libs ./libs
COPY --from=builder /app/apps/api-gateway ./apps/api-gateway

# Set non-root user permissions
USER node

EXPOSE 3001

# Container Healthcheck
HEALTHCHECK --interval=20s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -f http://localhost:3001/health || exit 1

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "apps/api-gateway/dist/main.js"]
