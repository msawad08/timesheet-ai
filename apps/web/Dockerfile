# Multi-stage production build for Next.js Web Frontend
FROM node:20-alpine AS builder

WORKDIR /app

RUN apk add --no-cache libc6-compat

# Copy dependency manifests
COPY package*.json ./
COPY apps/web/package.json ./apps/web/

# Install dependencies
RUN npm ci

# Copy web application source
COPY apps/web ./apps/web
COPY tsconfig.json ./

# Accept build arguments for public URLs (can be overridden at build time)
ARG NEXT_PUBLIC_API_URL=http://localhost:3001
ARG NEXT_PUBLIC_GATEWAY_URL=http://localhost:3001
ARG NEXT_PUBLIC_AI_WORKER_URL=http://localhost:3002

ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
ENV NEXT_PUBLIC_GATEWAY_URL=${NEXT_PUBLIC_GATEWAY_URL}
ENV NEXT_PUBLIC_AI_WORKER_URL=${NEXT_PUBLIC_AI_WORKER_URL}
ENV NEXT_TELEMETRY_DISABLED=1

# Compile production build
RUN npm run build:web

# ----------------------------------------------------
# Production Runner Image
# ----------------------------------------------------
FROM node:20-alpine AS runner

WORKDIR /app

RUN apk add --no-cache curl dumb-init

ENV NODE_ENV=production
ENV PORT=3000
ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/web ./apps/web

USER node

EXPOSE 3000

HEALTHCHECK --interval=20s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -f http://localhost:3000/api/health || exit 1

ENTRYPOINT ["dumb-init", "--"]
CMD ["npm", "run", "start", "--workspace=apps/web"]
