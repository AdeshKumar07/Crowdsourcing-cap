# SIH26043 — Existing Monitoring & Logging Audit

**Project:** Digital Platform for Crowdsourcing Societal Challenges & Collaborative Problem Solving  
**Date:** 2026-11-30  
**Phase:** Module 17 — Phase A (Pre-Implementation Audit)

---

## 1. Existing Monitoring Capabilities

| Component | File(s) | Current Capability | Gaps Identified |
|---|---|---|---|
| **Backend Liveness & Dependency Health** | `backend/src/routes/health.routes.ts`, `backend/src/controllers/health.controller.ts`, `backend/src/controllers/ai-health.controller.ts`, `backend/src/services/health.service.ts`, `backend/src/services/ai-health.service.ts` | `GET /api/health` (liveness), `GET /api/health/database` (`SELECT 1`), `GET /api/health/ai` (FastAPI `/health` probe). | No explicit `/api/health/ready` readiness endpoint; no consolidated `PLATFORM_ADMIN` status endpoint including storage/uptime/metrics; DB query latency not recorded as a metric. |
| **AI Service Health** | `ai-service/app/main.py` | `GET /health` returns `{ status, geminiConfigured, model }`. | No structured request logging, no `X-Request-Id` correlation, no inference/timeout counters. |
| **Backend Request Logger** | `backend/src/middlewares/request-logger.ts` | Logs single-line JSON `{ method, path, status, durationMs }` via `console.info`. | Missing `timestamp`, `level`, `service`, `requestId`, `errorCategory`; no `X-Request-Id` response header; no `DEBUG`/`INFO`/`WARN`/`ERROR` filtering; noisy on repetitive `/health` probes. |
| **Error Handling** | `backend/src/middlewares/error-handler.ts` | Maps domain errors, Zod validation, JSON parse/size errors (`400`/`413`) and returns safe `500` JSON without stack traces. | Does not log unexpected `500` errors with `requestId` or record error events/metrics. |
| **Database Connection Monitoring** | `backend/src/config/database.ts` | Enforces `prod-ca-2021.crt` (`rejectUnauthorized: true`) in production; `pg.Pool` singleton. | Pool counts (`totalCount`, `idleCount`, `waitingCount`), query latency, and failed query counts are not surfaced to admin monitoring. |
| **Docker & Nginx** | `infra/docker-compose.prod.yml`, `frontend/nginx.conf` | Healthchecks for `frontend`, `backend`, `ai-service`; `restart: unless-stopped`; `json-file` log rotation (`10m` × `5`); Nginx `/api/` proxy and security headers. | Nginx uses default access/error logs; frontend lacks an ErrorBoundary and automatic session-expiration (`401`) UX handling. |
| **Analytics Dashboards** | `frontend/src/components/AnalyticsDashboard.tsx` | Domain analytics for challenges, projects, and government reviews. | No operational/system health, API metrics, or alert visibility for `PLATFORM_ADMIN`. |

---

## 2. Implementation Plan (Phases B–K)

1. **Structured Logging & Redaction**:
   - Upgrade `backend/src/middlewares/request-logger.ts` + add `backend/src/utils/logger.ts` (`timestamp`, `level`, `service`, `requestId`, `method`, `path`, `status`, `durationMs`, `errorCategory`, key redaction, `X-Request-Id` propagation, suppressed repetitive `/api/health` noise at `INFO`).
   - Add `ai-service/app/logging_config.py` + middleware in `ai-service/app/main.py` for structured JSON logging with `X-Request-Id` and zero secret/prompt logging.
   - Add `ErrorBoundary` + `401` session-expiration handling in `frontend/`.
2. **Health, Readiness & Lightweight Metrics + Alerting**:
   - Keep `GET /api/health`, `GET /api/health/database`, `GET /api/health/ai` intact; add `GET /api/health/ready`.
   - Add `backend/src/services/monitoring.service.ts` (in-memory metrics for requests, status classes, avg/slow response time, throughput, DB pool/query metrics, AI call/error/timeout stats, recent sanitized events/errors, and cooldown-throttled alert events).
   - Add `GET /api/monitoring/overview` and `GET /api/monitoring/metrics` restricted to `PLATFORM_ADMIN` via `authenticate` + `requireRoles("PLATFORM_ADMIN")`.
3. **Admin Monitoring Dashboard**:
   - Create `frontend/src/components/admin/SystemMonitoringDashboard.tsx` (`PLATFORM_ADMIN`-only tab in `App.tsx`).
4. **Tests & Documentation**:
   - Add `backend/tests/monitoring.test.ts` and `ai-service/tests/test_monitoring.py`.
   - Create `docs/PROJECT_DEMONSTRATION_GUIDE.md` and update `docs/PRODUCTION_OPERATIONS.md`, `docs/PROJECT_STATUS.md`, and `README.md`.
