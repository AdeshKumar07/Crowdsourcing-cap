# ChallengeCommons — Societal Challenge Platform (SIH26043)

Digital platform connecting citizens, public authorities, universities, students, faculty, industry partners, and platform administrators to crowdsource, evaluate, and collaboratively solve societal challenges.

## Key Capabilities

- **Public Landing & Auth Flow**: Public homepage (`/`), role-aware registration (`/register`) and login (`/login`), and protected role-specific dashboards (`/dashboard/*`) across all 7 RBAC roles.
- **Email OTP Verification**: New accounts receive a 6-digit email OTP (`OTP_EXPIRY_MINUTES=10`) via SMTP and must verify via `POST /api/auth/verify-email-otp` (with `POST /api/auth/resend-verification-otp`) before signing in.
- **Platform Assistant Chatbot**: Floating AI assistant widget visible on every page (`/`, `/login`, `/register`, `/dashboard/*`) backed by `POST /api/ai/chat` (FastAPI + Gemini with graceful fallback).
- **End-to-End Challenge Lifecycle**: Challenge intake, government review & prioritization, university/team matching, project execution, impact/funding tracking, and `PLATFORM_ADMIN` system monitoring.

## Architecture

The project is a modular monorepo with a React client, a Node.js API, a separate FastAPI AI service, and Supabase-managed PostgreSQL. The API owns database access; PostgreSQL is external and is not run by Docker Compose.

```mermaid
flowchart LR
  User[Users] --> Web[React + Vite]
  Web -->|REST| API[Express + TypeScript]
  API -->|Prisma over TLS| DB[(Supabase PostgreSQL)]
  API -->|Internal REST| AI[FastAPI AI service]
```

```text
frontend/       React + Vite + TypeScript
backend/        Node.js 22 + Express + TypeScript + Prisma
ai-service/     Python FastAPI service
infra/          Docker Compose for frontend, backend, and AI service
.env.example    Safe environment variable template
```

The backend includes health checks, JWT authentication with database-backed RBAC, and the challenge submission and discovery APIs. It reuses the existing Prisma domain schema and Supabase PostgreSQL database.

## Requirements

- Node.js 22 and npm
- Docker Desktop with Docker Compose v2 for the full container stack
- Python 3.11+ only when running the AI service directly

## Environment setup

Copy the example only when `.env` does not already exist, then add your Supabase database password to `DB_PASSWORD`:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

The configured Supabase Shared Session Pooler uses `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, and `DB_PASSWORD`. Prisma constructs a PostgreSQL URL from those values and requires `sslmode=require`. Keep `.env` private; it is ignored by Git. `.env.example` contains placeholders only.

`JWT_SECRET` is needed when token signing is used and must be a random value of at least 32 characters. `ALLOWED_ORIGINS` is a comma-separated list of browser origins. `AI_SERVICE_TOKEN` and `GEMINI_API_KEY` power the FastAPI AI capabilities and chatbot, and `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, and `OTP_EXPIRY_MINUTES` enable registration email OTP verification. Note that Docker Compose `.env` values containing spaces or `<...>` (such as `EMAIL_FROM`) should be wrapped in a single pair of quotes, e.g. `EMAIL_FROM="ChallengeCommons <you@example.com>"`.

## Run locally

From `backend/`:

```powershell
npm ci
npm run dev
```

The API listens on port 8081 by default. If started from `backend/`, environment loading reads the monorepo root `.env`; shell environment variables take precedence. You can override `PORT`, `NODE_ENV`, and `ALLOWED_ORIGINS` in the process environment.

| Endpoint | Purpose |
|---|---|
| `GET /api/health` | Process liveness; returns `{ "status": "ok", "service": "societal-challenge-platform-api" }` |
| `GET /api/health/database` | Runs a read-only `SELECT 1`; returns success only after a successful database query |
| `GET /api/health/ai` | Probes the configured FastAPI `/health` endpoint and reports whether it is reachable |

The database and AI health endpoints return HTTP 503 with generic responses when the dependency is not reachable. Internal errors and credentials are not returned to callers. The frontend displays these three health states through the Vite `/api` proxy; the production Nginx image proxies `/api` to the backend service.

Useful backend commands:

```powershell
npm run build
npm test
npm start
npm run prisma:validate
```

Authentication and role authorization endpoints, token settings, and logout behavior are documented in [docs/authentication.md](docs/authentication.md).
Challenge endpoints, access rules, category setup, and Storage status are documented in [docs/challenges.md](docs/challenges.md).

## Run with Docker Compose

From the repository root:

### 1. Validate & Start All Services (`frontend`, `backend`, `ai-service`)

```powershell
# Optional: validate resolved compose configuration
docker compose --env-file .env -f infra/docker-compose.yml config

# Build images and start all services in the background (detached)
docker compose --env-file .env -f infra/docker-compose.yml up -d --build
```

*(Omit `-d` if you want to keep logs attached to the current terminal.)*

Compose runs the frontend, backend, and AI service on a private bridge network. Supabase PostgreSQL remains external. The Vite development server proxies `/api` to the backend. Frontend and backend host ports bind to localhost; the AI service is internal-only.

| Service | Local access |
|---|---|
| Frontend | http://localhost:5173 |
| Backend | http://localhost:8081 |
| Backend liveness | http://localhost:8081/api/health |
| Backend database health | http://localhost:8081/api/health/database |
| AI service | Internal Compose DNS at `http://ai-service:8000/health` |

### 2. Inspect Status & Logs

```powershell
# Check container health and ports
docker compose --env-file .env -f infra/docker-compose.yml ps

# Follow live logs across all services (or append: backend / frontend / ai-service)
docker compose --env-file .env -f infra/docker-compose.yml logs -f
```

### 3. Stop / Restart / Remove Containers

```powershell
# Stop running containers without removing them (fast restart later with `start`)
docker compose --env-file .env -f infra/docker-compose.yml stop

# Start previously stopped containers without rebuilding
docker compose --env-file .env -f infra/docker-compose.yml start

# Stop and remove containers + bridge network (recommended full shutdown)
docker compose --env-file .env -f infra/docker-compose.yml down

# Stop, remove containers/network, AND delete locally built Docker images
docker compose --env-file .env -f infra/docker-compose.yml down --rmi local
```

### 4. Production Docker Stack (`infra/docker-compose.prod.yml`)

```powershell
# Build and start production Nginx + backend + AI service on port 80
docker compose --env-file .env -f infra/docker-compose.prod.yml up -d --build

# Stop and remove production stack
docker compose --env-file .env -f infra/docker-compose.prod.yml down
```

## Run the AI service directly

```powershell
cd ai-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

## Security and deployment notes

- Never commit `.env`, add secrets to browser-exposed `VITE_*` variables, or log database credentials.
- The backend connects to Supabase with the database username/password. A Supabase service-role key is not used for JDBC/Prisma connectivity.
- Challenge management uses the existing Prisma models; no new migration was added for this module.
- The AI service provides `/health` and internal token-protected `/api/ai/*` Gemini endpoints (`classify`, `prioritize`, `detect-duplicates`, `recommend-universities`).
- Configure the same database and origin variables in the backend deployment's secret/environment settings. Do not bake secrets into Docker image layers or build arguments.
- The backend container runs as the unprivileged Node user and has a liveness health check.

## Production Deployment

- Production Compose configuration: [infra/docker-compose.prod.yml](infra/docker-compose.prod.yml) (internal-only backend `8080` and AI service `8000`, public Nginx `80`, read-only CA mount `/run/certs/prod-ca-2021.crt`).
- Reference HTTPS configuration: [infra/nginx/https.conf.example](infra/nginx/https.conf.example).
- Deployment plan, operations runbook, monitoring audit, demonstration guide, and hosting comparison:
  - [docs/PRODUCTION_DEPLOYMENT_PLAN.md](docs/PRODUCTION_DEPLOYMENT_PLAN.md)
  - [docs/PRODUCTION_OPERATIONS.md](docs/PRODUCTION_OPERATIONS.md)
  - [docs/DEPLOYMENT_RUNBOOK.md](docs/DEPLOYMENT_RUNBOOK.md)
  - [docs/MONITORING_AUDIT.md](docs/MONITORING_AUDIT.md)
  - [docs/PROJECT_DEMONSTRATION_GUIDE.md](docs/PROJECT_DEMONSTRATION_GUIDE.md)
  - [docs/ROLE_DASHBOARD_MATRIX.md](docs/ROLE_DASHBOARD_MATRIX.md)
  - [docs/RBAC_PERMISSION_MATRIX.md](docs/RBAC_PERMISSION_MATRIX.md)
  - [docs/DASHBOARD_IMPLEMENTATION_REPORT.md](docs/DASHBOARD_IMPLEMENTATION_REPORT.md)
