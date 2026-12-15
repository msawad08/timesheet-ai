# TODO

Findings from a code review of the repository. Items are ordered by priority.
File references point to the code as of commit `0b0b8a9`.

## P0: Security (fix first)

- [x] **Self-role escalation.** `apps/api-gateway/src/user/user.service.ts` `updateRole` never checks the caller's role. Any DEVELOPER can `PUT /api/users/:id/role` with `ADMIN` on their own account. Add role guards to `UserController` (invite, role change, delete).
- [x] **Self-serve ADMIN registration into existing tenants.** `apps/api-gateway/src/auth/auth.service.ts` `register` reuses an existing tenant found by slug and creates the new user as `ADMIN`. Require an invite or a separate tenant-creation flow.
- [x] **No role checks on project routes.** `apps/api-gateway/src/project/project.controller.ts` lets any authenticated user create, update and delete projects. Deleting a project cascades to its time entries.
- [x] **AI worker unauthenticated fallback.** `apps/ai-worker/src/main.ts` `validateSession` falls back to the `dev@default.com` user even with no token, and returns a mock user when `NODE_ENV !== 'production'`. Remove both fallbacks and fail closed in every environment.
- [x] **Cross-tenant leak in project matching.** `apps/ai-worker/src/matching/project-matcher.ts`: when the user has no project assignments, the query drops the filter and matches active projects from all tenants. Always scope by `tenantId`.
- [x] **Automatic login with a known password (web).** `apps/web/.../layout.tsx` signed every visitor in as `dev@default.com`. Login also prefilled credentials and entered the dashboard on failure. Fixed.
- [x] **Cross-tenant write on time-entry update.** `apps/api-gateway/src/time-entry/time-entry.service.ts` `update` does not check that a new `projectId` belongs to the caller's tenant.
- [x] **Hardcoded and default secrets.**
  - JWT secret falls back to `'development-secret'` in `auth.service.ts` and `jwt.strategy.ts`.
  - Invited users get the password `Password123!` (`user.service.ts`). Generate per-user invite passwords or send an invite link.
  - `docker-compose.prod.yml` defaults the JWT, Postgres and Redis passwords to fixed strings.
  - Postgres, Redis and Ollama ports are published to the host in the prod compose file.
- [ ] **Token storage and sessions.**
  - [ ] Access and refresh tokens are stored in `localStorage`, so any XSS can read them. Move to httpOnly cookies. *Open: needs a decision on cookie domain, SameSite policy and CSRF protection.*
  - [x] Refresh tokens rotate, reuse revokes all sessions, and `POST /api/auth/logout` exists.
  - [x] CORS uses an explicit `CORS_ORIGINS` allowlist.
- [x] **Seed credentials.** `libs/core-prisma/prisma/seed.ts` creates `admin@default.com` and `dev@default.com` with a shared known password. Verify the bcrypt hash actually matches `Password123!`, and never run the seed against a real environment.

## P1: Functional correctness

- [x] **Vector matching is effectively dead.** Fixed: column is 768-dim, new entries are embedded best-effort, and the matcher passes a valid vector literal. Verified against local Postgres 16 with pgvector.
  - Schema uses `vector(384)` (`libs/core-prisma/prisma/migrations/*/migration.sql`), but `nomic-embed-text` produces 768-dimensional vectors.
  - `OllamaModelClient.getEmbeddings` swallows errors and returns `[]`.
  - Nothing writes `embedding` on `TimeEntry` create, so semantic matching never returns results.
  - Decide on one embedding dimension, migrate, and store embeddings on create.
- [x] **Silent mock data in the UI.** Fixed for team, projects and reports: load failures show an error, and failed mutations no longer change the UI. `apps/web/src/app/(dashboard)/team/page.tsx`, `reports/page.tsx` and `projects/page.tsx` show invented data when the API fails. Show an explicit offline state instead.
- [ ] **Chat endpoint cost and robustness.** Input is capped at 2000 characters and requests are rate-limited per user (`AI_RATE_LIMIT_PER_MINUTE`). *Still open: the limiter is per process, and the double LLM call.* Each message makes two LLM calls (streamed text, then structured parsing) with no caching or rate limiting. User text is interpolated directly into the prompt. Add rate limits and input length caps.
- [x] **Docs drift.** Clone URL fixed and `DEV_BYPASS_AUTH` removed.
  - README clone URL is `mohammedsawad-keianza/timesheet-ai`, but the remote is `msawad08/timesheet-ai`.
  - `.env.example` sets `DEV_BYPASS_AUTH="true"`, which the worker reads.
- [ ] **RBAC library unused.** Role guards now exist in the gateway, but CASL is still not used. Decide whether to wire it in or remove it. `libs/security-casl` is built and tested, but no controller uses it. Wire it in, or remove it, so authorization lives in one place.

## P2: Testing and CI

- [x] **Real-database isolation test.** Added `apps/api-gateway/test/tenant-isolation-db.e2e-spec.ts`, which runs when `DATABASE_URL` is set. The original mock-based spec remains.
- [x] **CI needs a Postgres service.** Added. CI applies migrations and seeds before tests.
- [ ] **Add tests** for the web app, which has none. The AI worker now has Jest tests for rate limiting and tenant-scoped matching.
- [ ] **Add CI steps:** lint, Docker image build and coverage reporting. A production `npm audit` runs at high severity, non-blocking.

## P3: Maintainability

- [ ] Add `.env.example` checks in CI so new variables stay documented.
- [ ] Add a token-refresh flow in the web client (the API now supports refresh and logout).
- [ ] Document the role matrix (ADMIN, MANAGER, DEVELOPER, etc.) in the README.
