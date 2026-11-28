# Societal Challenge Platform

Foundation for a platform connecting citizens, public authorities, universities, students, faculty, and industry partners to work on societal challenges.

## Architecture

The system uses a modular monolith for the Spring Boot REST API, a separate FastAPI AI service, and PostgreSQL as the authoritative relational database. The browser talks only to the API for application data. The backend calls the AI service over internal REST; AI provider credentials remain server-side. The AI service does not access PostgreSQL.

```mermaid
flowchart LR
  User[Users] --> Web[React web app]
  Web -->|REST over HTTPS| API[Spring Boot modular monolith]
  API -->|JDBC / JPA| DB[(PostgreSQL)]
  API -->|Internal REST| AI[FastAPI AI service]
  API -. future uploads .-> Storage[Supabase Storage]
```

```mermaid
flowchart LR
  subgraph Compose[Local Docker Compose network]
    FE[frontend :5173]
    BE[backend :8080]
    AIS[ai-service :8000]
    PG[(postgres :5432)]
    VOL[(postgres_data volume)]
    FE --> BE
    BE --> AIS
    BE --> PG
    PG --- VOL
  end
```

## Repository layout

```text
frontend/       React + Vite + TypeScript; development and production Docker stages
backend/        Java 21 + Spring Boot modular monolith
ai-service/    FastAPI service boundary and health endpoint
infra/          Docker Compose definition
.env.example    Local environment variable names and safe placeholders
```

### Component responsibilities

- **Frontend:** UI, routing, client-side validation, and REST calls. Browser-exposed Vite variables are public configuration, never secrets.
- **Backend:** API, identity and access control, validation, domain modules, orchestration, and database ownership.
- **AI service:** AI-specific processing and future Gemini integration behind backend-controlled REST calls.
- **PostgreSQL:** System of record. The backend alone reads and writes application tables.
- **Object storage:** Supabase Storage can hold future file bytes; PostgreSQL holds metadata and ownership.

### Authentication and data evolution

Spring Security will own identity and authorization. Before implementing login, choose token/cookie behavior based on the deployed frontend/API origins; favor short-lived credentials in Secure, HttpOnly cookies with CSRF protection where cookie authentication is used. Enforce roles and permissions in the backend. Hash passwords with an adaptive password hash. Keep signing keys and provider credentials in deployment secret stores.

Use relational tables with foreign keys and module ownership. Add versioned schema migrations before domain entities are introduced; production schema changes must not rely on Hibernate auto-creation. The starter disables Flyway until migrations are added and configures Hibernate to validate schemas.

## Prerequisites

- Git
- Docker Desktop with Docker Compose v2 (recommended for the complete stack)
- For running services outside Docker: Node.js 22 and npm, Java 21 and Maven 3.9+, Python 3.11+

Check the installations with `node --version`, `npm --version`, `java -version`, `mvn --version`, `python --version`, `docker --version`, and `docker compose version`.

## Installation and local development

### Run the complete stack with Docker Compose

From the repository root:

```powershell
Copy-Item .env.example .env
docker compose -f infra/docker-compose.yml config
docker compose -f infra/docker-compose.yml up --build
```

The `.env.example` values are local placeholders. Change them for your machine before use if needed. Compose binds host ports to `127.0.0.1`; edit `.env` to change the frontend, backend, or PostgreSQL host ports. First startup builds the application images and downloads PostgreSQL if it is not already cached.

| Service | Local URL | Notes |
|---|---|---|
| Frontend | http://localhost:5173 | Vite development server; `/api` requests proxy to the backend |
| Backend | http://localhost:8080 | Spring Boot API |
| Backend health | http://localhost:8080/actuator/health | Actuator readiness/liveness information |
| PostgreSQL | `localhost:5432` | Host access for local database tools; credentials from `.env` |
| AI service | `http://ai-service:8000` | Internal Compose DNS only; health endpoint is `http://ai-service:8000/health` from the Compose network |

Check runtime state and health with:

```powershell
docker compose -f infra/docker-compose.yml ps
docker compose -f infra/docker-compose.yml logs -f backend ai-service postgres
```

Stop services with `docker compose -f infra/docker-compose.yml down`. The named `postgres_data` volume is retained. To intentionally remove local database data as well, use `docker compose -f infra/docker-compose.yml down --volumes`.

### Run each service outside Docker

Install dependencies from the corresponding directory:

```powershell
cd frontend
npm ci
npm run dev
```

```powershell
cd backend
mvn clean verify
mvn spring-boot:run
```

```powershell
cd ai-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

For native backend startup, provide a PostgreSQL instance and set `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, and `SPRING_DATASOURCE_PASSWORD`. For native Vite startup, `/api` proxies to `http://localhost:8080` by default. `VITE_API_PROXY_TARGET` can override this for local development.

## Troubleshooting

- **Port already in use:** Change `FRONTEND_PORT`, `BACKEND_PORT`, or `POSTGRES_PORT` in `.env`, then recreate Compose services.
- **Services remain unhealthy:** Inspect `docker compose -f infra/docker-compose.yml logs postgres backend ai-service`; PostgreSQL must become healthy before the backend can start.
- **Backend cannot connect to PostgreSQL:** Inside Compose the hostname is `postgres` and the port is `5432`, regardless of host port mapping. Confirm database name/user/password values match in `.env`.
- **Frontend cannot reach the API:** In Compose the Vite proxy target is `http://backend:8080`. From a host-run Vite server the default target is `http://localhost:8080`.
- **Stale dependency modules:** Run `npm ci` in `frontend`. For a Compose reset of only frontend dependencies, recreate the `frontend_node_modules` volume.
- **Reset local database:** `docker compose -f infra/docker-compose.yml down --volumes` removes the named database volume and its data.

PostgreSQL and all application services share a private Compose bridge network. The AI service has no published host port. Compose health checks gate dependent service startup; backend code should still add connection retry behavior for runtime restarts.

## Cloud deployment direction

- Deploy `frontend/` to Vercel as a static site, with the API base URL configured for each environment.
- Deploy the backend and AI service as separate Render Docker services, ideally in one region and on private service networking. If private networking is unavailable, authenticate service calls and restrict access.
- Use managed PostgreSQL from Supabase or Neon, with TLS and a checked plan for connection limits, backups, and retention.
- Add Supabase Storage only when upload functionality is designed.

Free plans can sleep, cold-start, cap CPU/RAM, database connections, storage, and bandwidth, or provide limited backup guarantees. These constraints can slow chained API-to-AI demos. Check current plan terms at deployment time and keep a non-Gemini fallback for demonstrations. Provider free tiers are not assumed to guarantee production availability.

## Environment and secrets

`.env` is ignored by Git. `.env.example` contains only variable names and local placeholder values. Compose passes database settings, allowed origins, and backend-to-AI configuration as environment variables. Production credentials belong in the relevant hosting provider's secret settings. Never put secrets in frontend variables, Docker build arguments, image layers, source control, or logs. Use separate development, preview, and production values and rotate any credential that is exposed.

## Docker and CI/CD direction

The frontend image has a Node development target and a multi-stage static production target. The backend builds with Maven and runs the packaged JAR on a Java 21 runtime image as a non-root user. The AI image installs pinned Python packages in a build stage and runs Uvicorn as a non-root user. Compose supplies a private bridge network, persistent PostgreSQL volume, health checks, and only the host port mappings needed for local work.

Future GitHub Actions should validate frontend builds, backend Maven checks, AI service checks, and Docker image builds on pull requests; add dependency/image scanning; then deploy protected main-branch builds to hosting providers. Add preview/prod secret separation, migration release steps, post-deploy health checks, and a rollback procedure before production use.

## Roadmap

1. Foundation and local service connectivity (current).
2. Add backend module conventions, security configuration, and versioned migrations.
3. Add frontend routing, UI system, and typed API client.
4. Define authenticated backend-to-AI API and bounded timeout behavior.
5. Configure managed database, storage if needed, and cloud deployment.
6. Add CI/CD, monitoring, backups, and product capabilities in small increments.
