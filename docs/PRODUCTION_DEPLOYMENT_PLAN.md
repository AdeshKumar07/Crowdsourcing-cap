# SIH26043 — Production Deployment Plan

**Project:** Digital Platform for Crowdsourcing Societal Challenges & Collaborative Problem Solving  
**Date:** 2026-11-30  
**Phase:** Phase 1 — Production Readiness Audit & Plan (Pre-Approval)

---

## 1. Production Readiness Audit Summary

An end-to-end inspection of the repository (`infra/docker-compose.yml`, `frontend/Dockerfile`, `backend/Dockerfile`, `ai-service/Dockerfile`, `frontend/nginx.conf`, `backend/src/config/env.ts`, `backend/src/config/database.ts`, `backend/src/app.ts`, `backend/src/routes/health.routes.ts`, `ai-service/app/config.py`, `ai-service/app/main.py`, `.gitignore`, `.env.example`, and `infra/certs/README.md`) was completed without modifying application code.

### Key Findings

| Area | Current State | Production Gap / Action Needed |
|---|---|---|
| **Docker Compose (`infra/docker-compose.yml`)** | Configured for `development` (`target: development`, Vite dev server on `5173`, bind-mounted `../frontend:/app`, `NODE_ENV:-development`, host port `8081` exposed on backend, no `restart` policies, no log rotation). | Keep `infra/docker-compose.yml` intact for local dev; create `infra/docker-compose.prod.yml` using multi-stage production targets, internal-only backend/AI ports, `restart: unless-stopped`, log rotation, and production health checks. |
| **Frontend (`frontend/Dockerfile`, `frontend/nginx.conf`)** | `frontend/Dockerfile` already has a multi-stage `production` target (`nginx:alpine`, `dist/` + `nginx.conf`). `nginx.conf` proxies `/api/` to `backend:8080` and falls back to `/index.html`. | Add `client_max_body_size` (aligned with Express `1mb` JSON limit or explicit attachment policy), security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, CSP, and HSTS when HTTPS is terminated), and HTTPS server configuration once hosting/domain is chosen. |
| **Backend (`backend/Dockerfile`, `backend/src/app.ts`)** | Clean multi-stage `node:22-alpine` runtime running as non-root `node` on `8080`, `NODE_ENV=production`, `HEALTHCHECK` on `/api/health`. `app.ts` enables `helmet()`, `cors()`, `express.json({ limit: "1mb" })`, `rateLimit()`, and `trust proxy = 1` in production. | Expose `8080` only on the internal Docker bridge network in `docker-compose.prod.yml` (reached via Nginx `/api/`). Ensure `ALLOWED_ORIGINS` matches the production HTTPS origin(s). |
| **AI Service (`ai-service/Dockerfile`, `ai-service/app/config.py`)** | Multi-stage `python:3.12-slim` runtime running as non-root `appuser` on `8000`. Enforces `AI_SERVICE_TOKEN` when configured (`token_required`). | Set a strong non-placeholder `AI_SERVICE_TOKEN` in both backend and AI service environments. Add container `HEALTHCHECK` in `docker-compose.prod.yml`. |
| **Database & TLS (`backend/src/config/database.ts`, `backend/prisma/migrations`)** | Uses external Supabase PostgreSQL (`pg` Pool + Prisma 7 adapter). In `NODE_ENV=production`, `assertDatabaseTlsConfiguration()` and `getDatabaseTlsOptions()` **require** `DB_SSL_CA_PATH` (default `/run/certs/prod-ca-2021.crt` in Compose) and enforce `rejectUnauthorized: true`. Initial migration `20261129000000_initial_sih26043` exists. | `infra/certs/prod-ca-2021.crt` is currently **missing** (only `README.md` is present). Must obtain official Supabase CA cert before production startup. Apply migrations via `npx prisma migrate deploy`. |
| **Secrets & `.gitignore`** | `.gitignore` excludes `.env`, `.env.*` (except `!.env.example`), `dist/`, `node_modules/`, and generated Prisma client. Frontend (`frontend/src/api.ts`) uses relative `/api/...` paths and never reads server secrets. | Clean up `.env` placeholders before deployment: `AI_SERVICE_TOKEN` is currently unset/placeholder; `SUPABASE_URL`, `SUPABASE_STORAGE_BUCKET`, `SUPABASE_SERVICE_ROLE_KEY` are placeholders; legacy unused `SPRING_PROFILES_ACTIVE` and duplicate `GEMINI_API_KEY` entries exist in local `.env`. |

---

## 2. Target Production Architecture

```text
                        HTTPS (443) / HTTP->HTTPS (80)
                                      │
                                      ▼
                     ┌─────────────────────────────────┐
                     │   Nginx (frontend production)   │
                     │   - Static React SPA (/dist)    │
                     │   - Security headers & TLS      │
                     │   - /api/* reverse proxy        │
                     └────────────────┬────────────────┘
                                      │ (internal Docker bridge network)
                                      ▼
                     ┌─────────────────────────────────┐
                     │   Backend (Node 22 + Express 5) │
                     │   - Port 8080 (internal only)   │
                     │   - JWT + DB-backed RBAC        │
                     │   - Helmet, CORS, Rate Limit    │
                     └───┬─────────────────────────┬───┘
                         │                         │
   (internal bridge,     │                         │ (TLS + prod-ca-2021.crt
    X-Service-Token)     ▼                         ▼  rejectUnauthorized=true)
          ┌──────────────────────────┐   ┌───────────────────────────────┐
          │ AI Service (FastAPI)     │   │ External Supabase PostgreSQL  │
          │ - Port 8000 (internal)   │   │ + Private Supabase Storage    │
          │ - Google Gemini SDK      │   └───────────────────────────────┘
          └──────────────────────────┘
```

- **No local PostgreSQL container**: External Supabase PostgreSQL remains the sole database.
- **Network isolation**: Only Nginx (`80`/`443`) is published externally; `backend:8080` and `ai-service:8000` are internal to the Docker network.

---

## 3. Deployment Stages

1. **Phase 2 — Production Environment Configuration**:
   - Download official Supabase CA certificate to `infra/certs/prod-ca-2021.crt` and verify it (`openssl x509 -in infra/certs/prod-ca-2021.crt -text -noout`).
   - Generate strong random secrets for `JWT_SECRET` (≥32 bytes) and `AI_SERVICE_TOKEN`.
   - Set `NODE_ENV=production`, `PORT=8080`, `ALLOWED_ORIGINS` (production HTTPS origin), `AI_SERVICE_BASE_URL=http://ai-service:8000`, `GEMINI_API_KEY`, and (if Storage is enabled) `SUPABASE_URL`, `SUPABASE_STORAGE_BUCKET`, `SUPABASE_SERVICE_ROLE_KEY`.
2. **Phase 3 — Production Docker Setup (`infra/docker-compose.prod.yml`)**:
   - Create `infra/docker-compose.prod.yml` using `frontend` (`target: production`), `backend`, and `ai-service` production images.
   - Configure `restart: unless-stopped`, internal bridge network, read-only cert mount `../infra/certs:/run/certs:ro`, `json-file` log rotation (`max-size`, `max-file`), and health checks on all 3 services.
   - Preserve `infra/docker-compose.yml` for local development.
3. **Phase 4 — Nginx & HTTPS Hardening**:
   - Harden `frontend/nginx.conf` (or a dedicated production Nginx config) with SPA fallback (`try_files $uri $uri/ /index.html`), `/api/` proxy forwarding (`Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`), `client_max_body_size 2m`, `server_tokens off`, and security headers.
   - Configure TLS termination appropriate to the approved hosting provider (reverse proxy / Let's Encrypt / platform-managed SSL).
4. **Phase 5 — Database Migration & TLS Verification**:
   - Verify `npx prisma migrate status` against Supabase with `NODE_ENV=production` and `DB_SSL_CA_PATH` pointing to `infra/certs/prod-ca-2021.crt`.
   - Apply pending migrations non-destructively via `npx prisma migrate deploy`.
   - Verify `GET /api/health/database` returns HTTP `200`.
5. **Phase 6 — AI & Storage Integration Verification**:
   - Verify `GET /api/health/ai`, Express-to-FastAPI `AI_SERVICE_TOKEN` enforcement, and Gemini classification/priority/duplicate/recommendation endpoints.
   - Verify Supabase Storage signed upload/download if Storage credentials are provided; otherwise document as `BLOCKED`.
6. **Phase 7 — Hosting Selection & Deployment Execution** *(requires user approval)*:
   - Compare suitable Docker-capable hosting options (e.g., DigitalOcean Droplet / AWS EC2 / Hetzner VPS with Docker Compose + Let's Encrypt, Railway, Render, Fly.io) on cost, Docker Compose support, persistent deployment, env management, networking, logs, HTTPS, and complexity.
   - Wait for explicit user approval before provisioning or deploying to any provider.
7. **Phase 8 — Production Verification & Phase 9 — Documentation**:
   - Execute full 18-point production smoke, auth/RBAC, workflow, HTTPS/security-header, and browser console/500 checks; update `docs/PROJECT_STATUS.md`, `docs/PRODUCTION_DEPLOYMENT_PLAN.md`, and `README.md`.

---

## 4. Prerequisites & Environment Variables

### Backend (`backend` container)

| Variable | Required | Production Requirement |
|---|---|---|
| `NODE_ENV` | Yes | `production` |
| `PORT` | Yes | `8080` |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`, `DB_POOL_SIZE` | Yes | Supabase pooler credentials |
| `DB_SSL_CA_PATH` | Yes | `/run/certs/prod-ca-2021.crt` (must exist; `rejectUnauthorized: true`) |
| `JWT_SECRET` | Yes | Random secret ≥32 bytes |
| `JWT_ACCESS_TOKEN_TTL` | Yes | e.g. `15m` |
| `ALLOWED_ORIGINS` | Yes | Production HTTPS origin(s), comma-separated |
| `AI_SERVICE_BASE_URL` | Yes | `http://ai-service:8000` |
| `AI_SERVICE_TOKEN` | Yes | Shared random internal service token |
| `AI_REQUEST_TIMEOUT_SECONDS` | Optional | Default `20` |
| `SUPABASE_URL`, `SUPABASE_STORAGE_BUCKET`, `SUPABASE_SERVICE_ROLE_KEY` | Conditional | Required for private attachment upload/download; server-side only |

### AI Service (`ai-service` container)

| Variable | Required | Production Requirement |
|---|---|---|
| `GEMINI_API_KEY` | Yes | Valid Google Gemini API key |
| `AI_SERVICE_TOKEN` | Yes | Same shared internal token as backend |
| `GEMINI_MODEL`, `GEMINI_EMBEDDING_MODEL` | Optional | Defaults `gemini-2.5-flash`, `text-embedding-004` |
| `AI_REQUEST_TIMEOUT_SECONDS` | Optional | Default `20` |

---

## 5. Identified Deployment Blockers

1. **Missing Supabase CA Certificate (`infra/certs/prod-ca-2021.crt`)**: Production backend startup (`assertDatabaseTlsConfiguration()`) intentionally fails without this file.
2. **Unconfigured `AI_SERVICE_TOKEN`**: Currently a placeholder in `.env`; without a real shared token, internal AI service endpoints run without token enforcement.
3. **Unconfigured Supabase Storage Credentials** (`SUPABASE_URL`, `SUPABASE_STORAGE_BUCKET`, `SUPABASE_SERVICE_ROLE_KEY`): Attachment upload/download remains blocked until a private bucket and service-role key are provided.
4. **Hosting Provider & Domain / HTTPS Certificate**: Target production host, domain name, and TLS termination strategy require user selection and approval in Phase 7.
5. **Local Docker Engine Inactive**: Docker Desktop daemon was not running during this audit (`//./pipe/dockerDesktopLinuxEngine` unavailable), so local container build verification requires starting Docker Desktop (or building directly on the target host).

---

## 6. Risks & Rollback Strategy

### Key Risks

- **TLS/DB startup failure**: Missing or mismatched `prod-ca-2021.crt` blocks backend boot in `NODE_ENV=production`.
- **CORS / Proxy misconfiguration**: Missing `ALLOWED_ORIGINS` match or missing `X-Forwarded-*` headers breaks browser login or rate-limit IP attribution behind Nginx.
- **Non-idempotent migration failure**: Schema drift between Supabase and `backend/prisma/migrations/` could halt `prisma migrate deploy`.
- **In-memory rate limiting**: Express `rateLimit` is single-instance in-memory; horizontal scaling would require a shared store later.

### Rollback Strategy

1. **Application / Container Rollback**:
   - Tag production images with release versions/commit SHAs before deploying (`docker compose -f infra/docker-compose.prod.yml build`).
   - If a release fails health checks (`/api/health`, `/api/health/database`, `/api/health/ai`), re-deploy the previous tagged image or `git checkout <previous-tag>` and run `docker compose -f infra/docker-compose.prod.yml up -d --no-build`.
2. **Configuration Rollback**:
   - Keep a backup of the previous working `.env` outside git; restore and restart affected containers (`docker compose -f infra/docker-compose.prod.yml up -d`).
3. **Database Rollback**:
   - **Never** run `prisma migrate reset` or destructive drops in production.
   - Always take a Supabase snapshot/backup before running `npx prisma migrate deploy`.
   - If a migration introduces a breaking change, restore from the pre-deployment Supabase backup or apply a forward-fix SQL migration.

---

## 7. Execution Status (Module 16)

| Phase | Status | Notes / Evidence |
|---|---|---|
| Phase A — Production Env Config | **Completed (with external blockers)** | Generated 32-byte `AI_SERVICE_TOKEN`, removed duplicate `GEMINI_API_KEY` and obsolete `DB_URL` / `SPRING_PROFILES_ACTIVE` from `.env`. `infra/certs/prod-ca-2021.crt` and Supabase Storage creds remain `BLOCKED`. |
| Phase B — Production Docker Config | **Completed** | Created `infra/docker-compose.prod.yml`; validated via `docker compose --env-file .env -f infra/docker-compose.prod.yml config --quiet` (exit 0) and built all 3 images. |
| Phase C — Nginx Production Hardening | **Completed** | Hardened `frontend/nginx.conf` (`server_tokens off`, `client_max_body_size 2m`, CSP/security headers, `/assets/` immutable caching, `/api/` `no-store`) and added `infra/nginx/https.conf.example`. |
| Phase D — Database & Migrations | **Verified (TLS Blocked)** | `npx prisma migrate status` confirmed `1 migration found` and `Database schema is up to date!`; production TLS guard verified to reject startup when `prod-ca-2021.crt` is missing. |
| Phase E — AI Service Integration | **Verified** | Production `ai-service` container `/health` (`200`), `X-AI-Service-Token` enforcement (`401` without token), and live Gemini classification (`200`) verified. |
| Phase F — Supabase Storage | **Blocked** | Placeholder credentials; `storageConfigured === false` verified safely without exposing service-role key. |
| Phase G — Hosting & Public Deploy | **Awaiting Approval** | Hosting comparison and runbook documented in `docs/DEPLOYMENT_RUNBOOK.md`; no paid infrastructure created. |
| Phase J/K — Operations & Docs | **Completed** | Created `docs/PRODUCTION_OPERATIONS.md` and `docs/DEPLOYMENT_RUNBOOK.md`; updated `docs/PROJECT_STATUS.md` and `README.md`. |
