# SIH26043 — Production Operations & Rollback Runbook

**Project:** Digital Platform for Crowdsourcing Societal Challenges & Collaborative Problem Solving  
**Date:** 2026-11-30

---

## 1. Operational Commands (`infra/docker-compose.prod.yml`)

All production Compose commands should be run from the repository root with the Git-ignored `.env` file:

### Validate Configuration
```bash
docker compose --env-file .env -f infra/docker-compose.prod.yml config
```

### Build & Start Stack
```bash
docker compose --env-file .env -f infra/docker-compose.prod.yml build
docker compose --env-file .env -f infra/docker-compose.prod.yml up -d
```

### Check Container & Health Status
```bash
docker compose --env-file .env -f infra/docker-compose.prod.yml ps
```

### View Service Logs (JSON log rotation: 10m × 5 files)
```bash
docker compose --env-file .env -f infra/docker-compose.prod.yml logs -f --tail=100
docker compose --env-file .env -f infra/docker-compose.prod.yml logs -f backend
docker compose --env-file .env -f infra/docker-compose.prod.yml logs -f ai-service
docker compose --env-file .env -f infra/docker-compose.prod.yml logs -f frontend
```

### Graceful Shutdown
```bash
docker compose --env-file .env -f infra/docker-compose.prod.yml down
```
*(Never use `down -v` if you need to retain `backend_logs` volume data.)*

---

## 2. Health-Check & Monitoring Endpoints

| Check | URL / Method | Expected Status | Meaning |
|---|---|---|---|
| Frontend SPA | `GET /index.html` (via Nginx `:80`) | `200 OK` | Nginx serving built React SPA |
| Backend Liveness | `GET /api/health` | `200 OK` | Express process alive |
| Backend Readiness | `GET /api/health/ready` | `200 OK` / `503` | Ready when Supabase DB responds; reports AI/Storage state |
| Database Health | `GET /api/health/database` | `200 OK` | `SELECT 1` succeeded over TLS against Supabase |
| AI Service Health | `GET /api/health/ai` | `200 OK` | Backend reached `http://ai-service:8000/health` |
| Direct AI Health (internal) | `http://ai-service:8000/health` | `200 OK` | FastAPI alive & reports `geminiConfigured` |
| Admin Monitoring Overview | `GET /api/monitoring/overview` (`PLATFORM_ADMIN`) | `200 OK` | Consolidated status, HTTP/DB/AI metrics, events, alerts |
| Admin Metrics / Prometheus | `GET /api/monitoring/metrics?format=prometheus` (`PLATFORM_ADMIN`) | `200 OK` | JSON metrics or Prometheus text exposition |

### Logging & Alerting Thresholds
- **Structured JSON Logs**: Both `backend` (`X-Request-Id`, `timestamp`, `level`, `service`, `method`, `path`, `status`, `durationMs`, `errorCategory`) and `ai-service` emit single-line JSON logs with sensitive keys (`password`, `secret`, `token`, `authorization`, `apiKey`, `serviceRoleKey`) redacted.
- **Alert Flood Prevention**: Cooldown window `ALERT_COOLDOWN_MS` (default `300000` ms / 5 min), slow request threshold `SLOW_REQUEST_THRESHOLD_MS` (default `1000` ms), 5xx error-rate alert threshold `ERROR_RATE_ALERT_THRESHOLD` (default `0.25` after `>=10` requests). External email/webhook alert delivery is pending provider configuration.

---

## 3. Database Migration & Pre-Migration Backup Checklist

1. **Confirm a Supabase backup/snapshot exists** in the Supabase Dashboard (Database → Backups) before applying any migration.
2. **Inspect migration status** (read-only):
   ```bash
   cd backend
   npx prisma migrate status
   ```
3. **Apply pending migrations** (never run `prisma migrate reset` or `db push --force-reset`):
   ```bash
   cd backend
   npx prisma migrate deploy
   ```
4. **Verify database health**:
   ```bash
   curl -fsS http://127.0.0.1/api/health/database
   ```

---

## 4. Rollback Procedure

### A. Release Image Tagging (Before Deploy)
Before deploying a new release, tag the currently working images with a timestamp or Git SHA:
```bash
docker tag crowdsourcing-prod-frontend:latest crowdsourcing-prod-frontend:rollback
docker tag crowdsourcing-prod-backend:latest crowdsourcing-prod-backend:rollback
docker tag crowdsourcing-prod-ai-service:latest crowdsourcing-prod-ai-service:rollback
```

### B. Application / Container Rollback
If a deployment fails health checks (`/api/health`, `/api/health/database`, `/api/health/ai`) or introduces regressions:
1. Restore the previous Git commit/tag (`git checkout <previous-tag>`) or re-tag `:rollback` back to `:latest`.
2. Restore the backed-up `.env` if environment variables changed.
3. Restart the stack without rebuilding broken code:
   ```bash
   docker compose --env-file .env -f infra/docker-compose.prod.yml up -d --no-build
   ```
4. Re-verify all health endpoints.

### C. Database Rollback / Forward-Fix Strategy
- **Never** execute `npx prisma migrate reset`, `DROP TABLE`, or `TRUNCATE` in production.
- If a migration causes a schema issue:
  1. Restore the application containers to the compatible release.
  2. Either restore the pre-deployment Supabase backup/PITR snapshot (if data integrity was affected) or author and deploy a non-destructive forward-fix Prisma migration (`npx prisma migrate deploy`).

---

## 5. Incident Troubleshooting

- **Backend exits immediately with `The Supabase CA certificate is required in production.`**:
  - Verify `infra/certs/prod-ca-2021.crt` exists and is readable, and `DB_SSL_CA_PATH=/run/certs/prod-ca-2021.crt` is mounted from `../infra/certs:/run/certs:ro`.
- **`GET /api/health/ai` returns `503`**:
  - Check `docker compose -f infra/docker-compose.prod.yml logs ai-service` and confirm `AI_SERVICE_TOKEN` matches in both `backend` and `ai-service`.
- **Browser login fails with CORS error**:
  - Confirm `ALLOWED_ORIGINS` in `.env` includes the exact `https://<domain>` origin.
- **Nginx `502 Bad Gateway` on `/api/`**:
  - Check `backend` health (`docker compose -f infra/docker-compose.prod.yml ps`) and ensure `backend` is on the shared `app` network.
