# Timesheet AI

An AI-assisted, multi-tenant timesheet platform designed for intuitive time tracking, intelligent project matching, and granular access control.

---

## Features

- **AI-Powered Natural Language Logging**: Convert everyday work descriptions into structured timesheet entries via streaming LLMs.
- **Semantic Project Matching**: Intelligently map logged activities to the right projects using vector embeddings with `pgvector`.
- **Multi-Tenant Architecture**: Robust data isolation supporting both cloud SaaS and self-hosted deployments.
- **Granular Access Control (ABAC)**: Dynamic, role- and attribute-based permissions powered by CASL and accelerated with Redis caching.
- **High-Performance Streaming Worker**: Dedicated Fastify service handling Server-Sent Events (SSE) for conversational AI interactions.
- **Modern Web Dashboard**: Intuitive timesheet grid and real-time AI assistant built with Next.js and Tailwind CSS.

---

## Repository Structure

The project is structured as an npm workspaces monorepo:

```text
timesheet-ai/
├── apps/
│   ├── api-gateway/       # NestJS REST API: Authentication, tenant & project management
│   ├── ai-worker/         # Fastify service: SSE streaming & conversational AI parsing
│   └── web/               # Next.js web application: Timesheet grid & AI chat interface
├── libs/
│   ├── core-prisma/       # Shared Prisma schema, migrations, and database client
│   ├── security-casl/     # Dynamic CASL ABAC permission rules & ability builder
│   └── shared-dto/        # Shared Data Transfer Objects and validation schemas
└── docker-compose.yml     # Local services: PostgreSQL (pgvector), Redis, and Ollama
```

---

## Tech Stack

- **Frontend**: Next.js 14, React 18, Tailwind CSS, Lucide Icons
- **Backend API Gateway**: NestJS, Passport JWT, Redis
- **AI Streaming Worker**: Fastify, Server-Sent Events (SSE), Ollama (`qwen2.5:7b`, `nomic-embed-text`)
- **Database & Cache**: PostgreSQL with `pgvector`, Prisma ORM, Redis
- **Security**: CASL (ABAC), bcrypt, JWT

---

## Getting Started

### Prerequisites

Ensure you have the following installed:
- [Node.js](https://nodejs.org/) (v20+)
- [npm](https://www.npmjs.com/) (v10+)
- [Docker & Docker Compose](https://www.docker.com/)

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/mohammedsawad-keianza/timesheet-ai.git
cd timesheet-ai
npm install
```

### 2. Start Infrastructure Services

Launch PostgreSQL (with `pgvector`), Redis, and Ollama:

```bash
docker compose up -d
```

> **Note**: The Ollama container automatically pulls the required models (`qwen2.5:7b` and `nomic-embed-text`) on initial startup.

### 3. Configure Environment Variables

Copy the provided `.env.example` file to `.env` at the repository root:

```bash
cp .env.example .env
```

The default `.env.example` comes preconfigured with local Docker Compose defaults:

```env
# Database Connection (PostgreSQL with pgvector)
DATABASE_URL="postgresql://timesheet_admin:SecretPassword123@localhost:5432/timesheet_db?schema=public"

# Redis Cache
REDIS_URL="redis://localhost:6379"

# API Gateway Configuration
JWT_SECRET="development-secret-key-12345"
ENV_MODE="SAAS"
PORT=3001

# Fastify AI Worker Configuration
GATEWAY_SESSION_URL="http://localhost:3001/api/auth/validate-session"
OLLAMA_URL="http://localhost:11434"
OLLAMA_MODEL="qwen2.5:7b"
OLLAMA_EMBED_MODEL="nomic-embed-text"

# Next.js Web Client Configuration
NEXT_PUBLIC_API_URL="http://localhost:3001"
NEXT_PUBLIC_AI_WORKER_URL="http://localhost:3002"
```

> **Note**: For running migrations directly inside `libs/core-prisma`, ensure `DATABASE_URL` is present in `libs/core-prisma/.env` or exported in your environment.

### 🏃 Running the Application Locally

When you are ready to test live against a database and Ollama:

```bash
# 1. Start database, cache, and local AI containers
docker compose up -d

# 2. Run initial database migration and seed default data
npm run db:migrate
npm run db:seed

# 3. Start all services concurrently
npm run dev
```

- **Web Client**: http://localhost:3000
- **API Gateway**: http://localhost:3001
- **Fastify AI Worker**: http://localhost:3002

#### Individual Service Commands

You can also run services individually:

```bash
# Start API Gateway (NestJS) -> http://localhost:3001
npm run dev:gateway

# Start AI Worker (Fastify) -> http://localhost:3002
npm run dev:worker

# Start Web Client (Next.js) -> http://localhost:3000
npm run dev:web
```

---

## 🐳 Docker & Container Orchestration

The platform provides production-grade multi-stage Docker builds and orchestration options for both development and production.

### Development Stack (Infrastructure Only)
Spin up PostgreSQL (with pgvector), Redis, and Ollama in the background while running applications natively:
```bash
docker compose up -d postgres redis ollama
```

### Full Monorepo Containerized Stack
Run all microservices and frontends simultaneously in containers with automated database migrations and healthchecks:
```bash
docker compose --profile full up -d --build
```

### Production Deployment Stack
Deploy the production-optimized stack with container restart policies, log rotation limits, password authentication, and multi-stage minimal images:
```bash
docker compose -f docker-compose.prod.yml up -d --build
```

The production file has **no default secrets**. You must provide these variables (for example in a root `.env` file that is not committed) or compose will refuse to start:

- `POSTGRES_PASSWORD`
- `REDIS_PASSWORD`
- `JWT_SECRET` (at least 16 characters)

Postgres, Redis and Ollama are reachable only on the internal Docker network and are not published to the host.

To monitor container status and health:
```bash
docker compose -f docker-compose.prod.yml ps
```

To stop all services:
```bash
docker compose -f docker-compose.prod.yml down
```

---

## Scripts Reference

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts all services (Gateway, Worker, Web) concurrently |
| `npm run build` | Builds all shared libraries and applications |
| `npm test` | Runs the full automated verification suite (CASL unit tests + E2E isolation tests) |
| `npm run test:casl` | Runs unit tests for CASL authorization logic |
| `npm run test:e2e` | Runs multi-tenant boundary and self-hosted mode E2E integration tests |
| `npm run db:generate` | Generates the Prisma client from schema |
| `npm run db:migrate` | Runs database migrations (development) |
| `npm run db:migrate:deploy` | Applies pending database migrations in production non-interactively |
| `npm run db:seed` | Seeds database with tenant, roles, and initial projects |
| `npm run dev:gateway` | Starts the API Gateway in development/watch mode |
| `npm run dev:worker` | Starts the AI Worker in development/watch mode |
| `npm run dev:web` | Starts the Next.js frontend in development mode |
| `npm run build:gateway` | Builds the API Gateway for production |
| `npm run build:worker` | Builds the AI Worker for production |
| `npm run build:web` | Builds the Next.js frontend for production |

---

## License

This project is licensed under the [MIT License](LICENSE).
