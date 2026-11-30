# SIH26043 — Project Status & Technical Handoff

**Project:** Digital Platform for Crowdsourcing Societal Challenges & Collaborative Problem Solving  
**Audit Date:** 2026-11-29  
**Git Branch:** `main` (uncommitted working-tree changes present from Java Spring Boot → Node.js/Express/Prisma migration, Challenge Management, and Frontend updates)

---

## 1. Project Architecture

The platform is a modular monorepo composed of three application services plus an external Supabase-managed PostgreSQL database:

- **Frontend (`frontend/`)**: React 19 + TypeScript SPA built with Vite. In development, Vite proxies `/api` requests to the backend (`VITE_API_PROXY_TARGET`, defaulting to `http://localhost:8081`). In production, Nginx serves the static bundle and proxies `/api/` to `http://backend:8080/api/`.
- **Backend (`backend/`)**: Node.js 22 + Express 5 + TypeScript REST API using Prisma 7 (`@prisma/adapter-pg` + `pg`) for database access. Owns all authentication, RBAC, validation (Zod), and database operations.
- **AI Service (`ai-service/`)**: Python 3.12 FastAPI service running on an internal-only port (`8000`). Currently provides a `/health` liveness endpoint; AI classification, duplicate detection, and university recommendation endpoints are not yet implemented.
- **Database**: External Supabase PostgreSQL (via Shared Session Pooler). Connected over TLS from the backend using `pg.Pool` and Prisma.

```text
[React + Vite / Nginx] --(/api/*)--> [Express + TypeScript + Prisma] --(TLS/pg)--> [Supabase PostgreSQL]
                                                |
                                      (internal HTTP :8000)
                                                v
                                       [FastAPI AI Service]
```

---

## 2. Directory Structure

```text
Crowdsourcing/
├── .env.example                    # Root environment template (no secrets)
├── .gitignore
├── README.md
├── ai-service/
│   ├── .dockerignore
│   ├── Dockerfile                  # Python 3.12-slim + uvicorn
│   ├── requirements.txt            # fastapi==0.115.12, uvicorn[standard]==0.34.2
│   └── app/
│       ├── __init__.py
│       └── main.py                 # FastAPI app with GET /health
├── backend/
│   ├── .dockerignore
│   ├── .env.example
│   ├── Dockerfile                  # Multi-stage Node 22-alpine build
│   ├── package.json
│   ├── prisma.config.ts            # Prisma 7 datasource config (sslmode=require)
│   ├── tsconfig.json
│   ├── prisma/
│   │   ├── schema.prisma           # 39 models, 21 enums
│   │   ├── seed.ts                 # Idempotent ChallengeCategory seeder (8 categories)
│   │   └── migrations/
│   │       ├── migration_lock.toml
│   │       └── 20261129000000_initial_sih26043/migration.sql
│   ├── src/
│   │   ├── app.ts                  # Express app, helmet, cors, rateLimit, routes, errorHandler
│   │   ├── server.ts               # TLS assertion, HTTP listen, graceful shutdown
│   │   ├── config/
│   │   │   ├── database.ts         # pg.Pool + PrismaPg singleton + TLS CA handling
│   │   │   └── env.ts              # Zod-validated env config
│   │   ├── controllers/            # ai-health, auth, health
│   │   ├── generated/prisma/       # Generated Prisma Client & types
│   │   ├── middlewares/            # authenticate, authorize-roles, error-handler, request-logger
│   │   ├── repositories/           # health.repository.ts
│   │   ├── routes/                 # auth.routes.ts, challenge.routes.ts, health.routes.ts
│   │   ├── services/               # ai-health, auth, auth.errors, health
│   │   ├── types/                  # express.d.ts (Request.auth typing)
│   │   ├── utils/                  # auth.ts (bcryptjs + jsonwebtoken)
│   │   └── validators/             # auth.validator.ts, challenge.validator.ts, common.validator.ts
│   └── tests/                      # Vitest suites: auth.test.ts, challenge.test.ts, health.test.ts
├── docs/
│   ├── authentication.md
│   ├── challenges.md
│   ├── database-design.md
│   └── PROJECT_STATUS.md           # This document
├── frontend/
│   ├── .dockerignore
│   ├── Dockerfile                  # Dev (Vite) + Prod (Nginx) targets
│   ├── index.html
│   ├── nginx.conf                  # SPA fallback + /api/ proxy
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── src/
│       ├── main.tsx                # Monolithic React app (Auth + Challenge Discovery & Submit)
│       └── style.css
└── infra/
    ├── docker-compose.yml          # frontend, backend, ai-service
    └── certs/
        └── README.md               # Instructions for prod-ca-2021.crt (cert file not yet present)
```

---

## 3. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19.1, Vite 6.4, TypeScript 5.8 |
| Production Frontend | Nginx (Alpine) |
| Backend | Node.js 22, Express 5.3, TypeScript 5.9, Zod 4.6 |
| ORM & Database | Prisma 7.10 (`@prisma/adapter-pg`), `pg` 8.23, Supabase PostgreSQL |
| Auth & Security | `jsonwebtoken` 9.0 (HS256), `bcryptjs` 3.0 (12 rounds), `helmet` 8.3, `cors`, `express-rate-limit` |
| Testing | Vitest 5.1, Supertest 7.3 |
| AI Service | Python 3.12, FastAPI 0.115.12, Uvicorn 0.34.2 |
| Containers | Docker + Docker Compose |

---

## 4. Completed Modules

1. **Foundation & Architecture**: Monorepo structure, TypeScript configurations, Express 5 app setup with Helmet, CORS, JSON body limit (`1mb`), request logging, global `/api` rate limiter, and centralized Zod/error handling.
2. **Database Design & Initial Migration**:
   - 39 Prisma models and 21 enums in `backend/prisma/schema.prisma`.
   - Initial SQL migration (`20261129000000_initial_sih26043`) with domain `CHECK` constraints, indexes, and seeded 7 `Role` rows (`CITIZEN`, `GOVERNMENT_REVIEWER`, `UNIVERSITY_ADMIN`, `STUDENT`, `FACULTY_MENTOR`, `INDUSTRY_PARTNER`, `PLATFORM_ADMIN`).
   - Verified live Supabase PostgreSQL connectivity (`GET /api/health/database` returns `200 OK` during test run).
   - Idempotent category seed script (`backend/prisma/seed.ts`) for 8 baseline categories.
3. **Health Endpoints**:
   - `GET /api/health` (liveness)
   - `GET /api/health/database` (`SELECT 1` probe)
   - `GET /api/health/ai` (probes `AI_SERVICE_BASE_URL/health`)
4. **Authentication & RBAC**:
   - Citizen registration (`POST /api/auth/register`) with email normalization, bcryptjs (12 rounds), `UserProfile` creation, and strict `CITIZEN`-only role assignment.
   - Login (`POST /api/auth/login`) with timing-safe dummy hash check, active-status check, `lastLoginAt` update, and HS256 JWT issuance.
   - `authenticate` middleware verifies JWT and reloads active status + current roles from PostgreSQL on every protected request.
   - `authorizeRoles(...)` middleware enforces DB-backed role checks.
   - Rate limiters on `/register` (5/hr) and `/login` (10/15m).
   - Verified by 6 passing Vitest tests in `backend/tests/auth.test.ts`.
5. **Challenge Management (Core CRUD + Attachment Integration Structure)**:
   - Backend `/api/challenges` routes (`categories`, `storage-status`, `POST /`, `GET /`, `GET /:id`, `PATCH /:id`, `DELETE /:id` soft-archive) with creator/staff visibility scoping, location upsert, tag upsert, and transactional `ChallengeStatusHistory`.
   - Backend attachment routes (`POST /:id/attachments/upload-url`, `POST /:id/attachments`, `GET /:id/attachments/:attachmentId/download-url`, `DELETE /:id/attachments/:attachmentId`) backed by `storage.service.ts` (private Supabase Storage signed upload/download URLs, MIME/10 MB validation, and `ChallengeAttachment` metadata in PostgreSQL). Returns `503` until `SUPABASE_URL`, `SUPABASE_STORAGE_BUCKET`, and `SUPABASE_SERVICE_ROLE_KEY` are configured.
   - Verified by 7 passing Vitest tests in `backend/tests/challenge.test.ts` (core CRUD; attachment routes are not yet unit/integration tested).
   - Modularized React frontend (`frontend/src/App.tsx`, `api.ts`, `types.ts`, `components/AuthScreen.tsx`, `ChallengeList.tsx`, `SubmitChallenge.tsx`, `ChallengeDetailModal.tsx`, `EditChallengeModal.tsx`) supporting discovery, My Challenges, submission, detail view, owner edit (`DRAFT`/`NEEDS_INFORMATION`), owner resubmit (`NEEDS_INFORMATION` → `SUBMITTED`), owner archive (`DRAFT`/`SUBMITTED`), and attachment upload/download UI.
6. **Government Review & Challenge Validation**:
   - Backend `/api/government` routes (`GET /challenges`, `GET /challenges/:id`, `POST /challenges/:id/start-review`, `POST /challenges/:id/approve`, `POST /challenges/:id/reject`, `POST /challenges/:id/request-changes`, `POST /challenges/:id/comments`, `GET /challenges/:id/comments`) restricted to `GOVERNMENT_REVIEWER` and `PLATFORM_ADMIN` with self-review prevention.
   - Controlled state transitions (`SUBMITTED → UNDER_REVIEW`, `UNDER_REVIEW → APPROVED | REJECTED | NEEDS_INFORMATION`, `NEEDS_INFORMATION → SUBMITTED` via citizen resubmit), transactional `ChallengeReview`, `ChallengeStatusHistory`, and `Notification` creation (`REVIEW_UPDATE`).
   - Internal reviewer notes stored via `Comment.isInternal = true` and hidden from non-staff callers.
   - Frontend `GovernmentDashboard.tsx` (real-time summary stats + paginated/filtered review queue) and `GovernmentReviewModal.tsx` (review actions, priority update, internal/public comments, review & status history).
7. **AI Intelligence (FastAPI + Gemini SDK + Node.js Integration)**:
   - Python FastAPI AI service (`ai-service/app/`) using official `google-genai` SDK with structured JSON outputs, timeouts, exponential-backoff retries, `X-AI-Service-Token` verification, and endpoints: `POST /api/ai/classify`, `POST /api/ai/prioritize`, `POST /api/ai/detect-duplicates` (embeddings + Gemini comparison), and `POST /api/ai/recommend-universities`.
   - Node.js integration (`backend/src/services/ai.service.ts`, `ai.controller.ts`, `ai.routes.ts`) persisting advisory results in `AIClassification`, `AIDuplicateMatch`, and `AIUniversityMatch` (`AIReviewState.PENDING`), plus non-blocking background analysis after `POST /api/challenges` and human review decision endpoints.
   - Frontend `AiInsightsPanel.tsx` displaying AI-suggested category, priority, reasoning, keywords, duplicate candidates, and university recommendations with "AI SUGGESTED" and "Pending Human Review" labels inside `ChallengeDetailModal.tsx` and `GovernmentReviewModal.tsx`.
   - **Note**: Live Gemini inference requires a valid `GEMINI_API_KEY` and `google-genai` installed (included in `ai-service/requirements.txt` for Docker).
8. **University Management**:
   - Backend `/api/universities` routes: `POST /` (`PLATFORM_ADMIN` only, with optional initial `UNIVERSITY_ADMIN` assignment), `GET /` (paginated, search, location/department/expertise filters), `GET /:id` (profile + departments + expertise + memberships + AI challenge recommendations), `PATCH /:id` (`PLATFORM_ADMIN` or associated `UNIVERSITY_ADMIN`), and full CRUD for `departments`, `expertise`, and `memberships` (enforcing same-university department invariant).
   - Frontend `UniversityDirectory.tsx` (directory, filters, pagination, `PLATFORM_ADMIN` registration form) and `UniversityProfileModal.tsx` (profile, departments, expertise, memberships, AI challenge recommendations, and admin management controls).
9. **Student & Faculty Mentor Management + Team Participation**:
   - Student routes (`/api/students/profile`, `/api/students/membership-request`, `/api/students`, `/api/students/:id`) reusing `UserProfile` + `UniversityMembership` + `Notification`.
   - Mentor routes (`/api/mentors/profile`, `/api/mentors`, `/api/mentors/:id`) reusing `UserProfile` + `UniversityMembership` + `TeamMentor`.
   - Team & Mentor Assignment routes (`/api/teams`, `/api/teams/:id`, `join-request`, `invitations`, `members/:memberId/approve`, `DELETE members/:memberId` soft-leave, `mentor-requests`, `mentors/:mentorId/approve`, `DELETE mentors/:mentorId`) with 8-member capacity limit and university eligibility checks.
   - Frontend `StudentPortal.tsx`, `MentorPortal.tsx`, and `TeamsHub.tsx`.
10. **Industry Collaboration & Partner Management**:
   - Backend `/api/industry` routes: partner registration/directory/detail/update (`IndustryPartner`), collaboration requests & university/admin review (`CollaborationRequest` with `ACCEPTED`/`DECLINED`/`UNDER_REVIEW` + notifications), partner support contributions (`PartnerSupport` with `Decimal(14,2)` amounts), and validated challenge/project opportunities (`/api/industry/opportunities`).
   - Frontend `IndustryPortal.tsx` (partner registration, directory, collaboration request form, support offers, and admin/university review controls).
11. **Project Lifecycle Management**:
   - Backend `/api/projects` routes: proposals (`POST/GET /proposals`, `POST /proposals/:proposalId/approve`), projects (`POST/GET /`, `GET/PATCH /:id`, `GET /:id/progress`), milestones (`POST/GET /:id/milestones`, `PATCH/DELETE /:id/milestones/:milestoneId`), deliverables (`POST/GET /:id/deliverables`, `PATCH /:id/deliverables/:deliverableId`), approvals (`POST/GET /:id/approvals` with `ProjectApprovalDecision` + `Notification`), test results (`POST/GET /:id/test-results`), and implementation (`POST/GET/PATCH /:id/implementation` requiring an `APPROVED` project approval).
   - Frontend `ProjectsPortal.tsx` and `ProjectDetailModal.tsx`.
12. **Notification System**:
   - Centralized non-blocking `notification.service.ts` (`notifyUser`, `notifyUsers`, pagination, unread count, mark read, mark all read, delete) + `/api/notifications` routes.
   - Integrated across Challenge submission, Government Review, AI analysis completion, Student/Team requests, Industry collaborations, and Project milestones/deliverables/approvals/implementation.
   - Frontend `NotificationCenter.tsx` + Notification Bell in `App.tsx` with 30s unread-count polling (in place of Supabase Realtime, which is not yet configured).
13. **Analytics & Dashboards**:
   - Backend `/api/analytics` routes (`overview`, `challenges`, `government`, `universities`, `projects`, `industry`, `impact`) using Prisma `count`/`groupBy` aggregations, date-range filters (`7d`, `30d`, `90d`, `all`), and strict role-based scoping.
   - Frontend `AnalyticsDashboard.tsx` and zero-dependency SVG `AnalyticsCharts.tsx` (`BarChart`, `DonutChart`, `LineChart`) with KPI cards, date-range selector, and role-appropriate sections.

---

## 5. Partially Implemented Modules

- **Docker & Environment**:
  - `infra/docker-compose.yml` and Dockerfiles exist, **but** `infra/certs/prod-ca-2021.crt` is missing. Development falls back to `rejectUnauthorized: false`; production startup will throw an error (`assertDatabaseTlsConfiguration()`).
- **Frontend Design Foundation**:
  - Functional UI exists in a single file (`frontend/src/main.tsx` + `style.css`), but there is no modular component/router structure, no role-aware navigation/dashboards, no UI for editing/archiving challenges (despite backend `PATCH`/`DELETE` support), and no health indicator UI (contrary to `README.md` line 62).
- **Challenge Management (Attachments)**:
  - Backend signed-URL integration (`storage.service.ts` + `attachment.routes.ts`) and frontend file-picker/download UI are implemented, **but** live file uploads/downloads are blocked until `SUPABASE_URL`, `SUPABASE_STORAGE_BUCKET`, and `SUPABASE_SERVICE_ROLE_KEY` are configured with a private bucket. Not yet tested against live Supabase Storage.
- **FastAPI AI Service**:
  - Only `GET /health` is implemented (`ai-service/app/main.py`). No AI endpoints, auth token verification (`AI_SERVICE_TOKEN`), or Gemini integration exist yet.

---

## 6. Pending Modules

Following the project roadmap, these modules have **zero** application/API/UI implementation yet (only database models exist):

1. **AI Intelligence** (`AIClassification`, `AIDuplicateMatch`, `AIUniversityMatch` — FastAPI endpoints + backend integration + reviewer acceptance/rejection).
3. **University Management** (`University`, `UniversityDepartment`, `UniversityExpertise`, `UniversityMembership`, `UniversityMembershipExpertise`).
4. **Student and Mentor Management** (`ProjectTeam`, `TeamMember`, `TeamMentor`, `ProjectProposal`, `ProposalDocument`, `ProposalReview`).
5. **Industry Collaboration** (`IndustryPartner`, `PartnerSupport`, `CollaborationRequest`).
6. **Project Lifecycle** (`Project`, `ProjectMilestone`, `ProjectDeliverable`, `ProjectApproval`, `ProjectTestResult`, `ProjectImplementation`, `Comment`).
7. **Notifications** (`Notification` creation, listing, mark-as-read).
8. **Analytics & Dashboards** (role-specific dashboards, platform metrics, `AuditLog` surfacing).
9. **Integration & Testing / Production Deployment / Monitoring**.

---

## 7. Existing API Endpoints

| Method | Path | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | API process liveness |
| `GET` | `/api/health/database` | Public | Executes `SELECT 1` against Supabase PostgreSQL |
| `GET` | `/api/health/ai` | Public | Probes FastAPI `/health` |
| `POST` | `/api/auth/register` | Public (5/hr) | Register `CITIZEN` user + profile |
| `POST` | `/api/auth/login` | Public (10/15m) | Authenticate and return Bearer JWT |
| `GET` | `/api/auth/me` | Bearer JWT | Return current `SafeUser` |
| `GET` | `/api/auth/verify` | Bearer JWT | Verify token & return current DB roles |
| `GET` | `/api/auth/admin-check` | `PLATFORM_ADMIN` | RBAC verification endpoint |
| `GET` | `/api/challenges/categories` | Bearer JWT | List active `ChallengeCategory` rows |
| `GET` | `/api/challenges/storage-status` | Bearer JWT | Return attachment storage configuration status & limits |
| `POST` | `/api/challenges` | `CITIZEN` | Create challenge (`SUBMITTED`), location, tags, history |
| `GET` | `/api/challenges` | Bearer JWT | Paginated/filtered list (scoped by role/ownership) |
| `GET` | `/api/challenges/:id` | Bearer JWT | Challenge detail (404 if restricted) |
| `PATCH` | `/api/challenges/:id` | `CITIZEN` (owner) | Edit in `DRAFT` or `NEEDS_INFORMATION` |
| `DELETE` | `/api/challenges/:id` | `CITIZEN` (owner) | Archive (`ARCHIVED`) in `DRAFT` or `SUBMITTED` |
| `POST` | `/api/challenges/:id/resubmit` | `CITIZEN` (owner) | Resubmit `NEEDS_INFORMATION` challenge back to `SUBMITTED` |
| `POST` | `/api/challenges/:id/attachments/upload-url` | `CITIZEN` (owner) | Issue signed Supabase Storage upload URL (503 if unconfigured) |
| `POST` | `/api/challenges/:id/attachments` | `CITIZEN` (owner) | Verify uploaded object & save `ChallengeAttachment` metadata |
| `GET` | `/api/challenges/:id/attachments/:attachmentId/download-url` | Bearer JWT (visible) | Issue short-lived signed download URL (120s) |
| `DELETE` | `/api/challenges/:id/attachments/:attachmentId` | `CITIZEN` (owner) | Delete attachment from storage & PostgreSQL |
| `GET` | `/api/government/challenges` | `GOVERNMENT_REVIEWER`, `PLATFORM_ADMIN` | Paginated/filtered review queue + live status summary counts |
| `GET` | `/api/government/challenges/:id` | `GOVERNMENT_REVIEWER`, `PLATFORM_ADMIN` | Full challenge review detail (reviews, comments, history, attachments) |
| `POST` | `/api/government/challenges/:id/start-review` | `GOVERNMENT_REVIEWER`, `PLATFORM_ADMIN` | Claim challenge (`SUBMITTED` → `UNDER_REVIEW`) |
| `POST` | `/api/government/challenges/:id/approve` | `GOVERNMENT_REVIEWER`, `PLATFORM_ADMIN` | Approve (`UNDER_REVIEW` → `APPROVED`), optional priority/summary |
| `POST` | `/api/government/challenges/:id/reject` | `GOVERNMENT_REVIEWER`, `PLATFORM_ADMIN` | Reject (`UNDER_REVIEW` → `REJECTED`) with required reason |
| `POST` | `/api/government/challenges/:id/request-changes` | `GOVERNMENT_REVIEWER`, `PLATFORM_ADMIN` | Request corrections (`UNDER_REVIEW` → `NEEDS_INFORMATION`) + notify citizen |
| `POST` | `/api/government/challenges/:id/comments` | `GOVERNMENT_REVIEWER`, `PLATFORM_ADMIN` | Add public review comment or internal note (`isInternal`) |
| `GET` | `/api/government/challenges/:id/comments` | `GOVERNMENT_REVIEWER`, `PLATFORM_ADMIN` | List review comments (internal notes restricted to staff) |
| `GET` | `/api/ai/challenges/:id` | Bearer JWT (visible) | Retrieve stored AI classifications, duplicate matches, and university matches |
| `POST` | `/api/ai/challenges/:id/analyze` | Owner `CITIZEN` or Staff | Trigger AI classification & priority suggestion |
| `POST` | `/api/ai/challenges/:id/detect-duplicates` | `GOVERNMENT_REVIEWER`, `PLATFORM_ADMIN` | Trigger AI duplicate challenge detection |
| `POST` | `/api/ai/challenges/:id/recommend-universities` | `GOVERNMENT_REVIEWER`, `PLATFORM_ADMIN` | Trigger AI university capability matching |
| `POST` | `/api/ai/:kind/:id/decision` | `GOVERNMENT_REVIEWER`, `PLATFORM_ADMIN` | Accept, reject, or dismiss AI suggestion (`classifications`, `duplicates`, `university-matches`) |
| `POST` | `/api/universities` | `PLATFORM_ADMIN` | Register university (with optional initial admin email) |
| `GET` | `/api/universities` | Bearer JWT | Paginated university directory with search/location/department/expertise filters |
| `GET` | `/api/universities/:id` | Bearer JWT | University profile, departments, expertise, memberships, and AI challenge matches |
| `PATCH` | `/api/universities/:id` | `PLATFORM_ADMIN` or uni `UNIVERSITY_ADMIN` | Update institutional profile |
| `GET/POST/PATCH/DELETE` | `/api/universities/:id/departments(/:departmentId)` | Read: JWT / Write: Admin | Manage university departments |
| `GET/POST/PATCH/DELETE` | `/api/universities/:id/expertise(/:expertiseId)` | Read: JWT / Write: Admin | Manage university expertise areas |
| `GET/POST/PATCH/DELETE` | `/api/universities/:id/memberships(/:membershipId)` | Read: JWT / Write: Admin | Manage university memberships (enforces same-university department) |
| `POST/GET/PATCH` | `/api/students/profile` | `STUDENT` | Create/view/update own student academic profile |
| `POST` | `/api/students/membership-request` | `STUDENT` | Request university membership (notifies uni admins) |
| `GET` | `/api/students`, `/api/students/:id` | Bearer JWT | Paginated student directory & detail |
| `POST/GET/PATCH` | `/api/mentors/profile` | `FACULTY_MENTOR` | Create/view/update own mentor profile & availability |
| `GET` | `/api/mentors`, `/api/mentors/:id` | Bearer JWT | Paginated mentor directory & detail |
| `GET/POST` | `/api/teams`, `/api/teams/:id` | Bearer JWT | List/create/view project teams |
| `POST/GET/DELETE` | `/api/teams/:id/join-request`, `invitations`, `members`, `approve` | Student / Lead / Admin | Team participation workflow (8-member cap, history via `leftAt`) |
| `GET/POST/DELETE` | `/api/teams/:id/mentors`, `mentor-requests`, `approve` | Lead / Mentor / Admin | Faculty mentor request & assignment workflow |
| `GET` | `/api/industry/opportunities` | Bearer JWT | Validated challenges & active projects for partners |
| `POST/GET/PATCH` | `/api/industry/partners(/:id)` | Partner / Admin / JWT | Industry partner registration, directory, profile, and verification |
| `POST/GET` | `/api/industry/collaborations(/:id)` | Partner / Admin | Submit and list collaboration requests |
| `POST` | `/api/industry/collaborations/:id/approve|reject|request-changes` | `UNIVERSITY_ADMIN`, `PLATFORM_ADMIN` | Review partner collaboration requests |
| `POST/GET/PATCH` | `/api/industry/supports(/:id)` | Partner / Admin / JWT | Record and manage project support offers (`Decimal(14,2)`) |
| `POST/GET` | `/api/projects/proposals`, `/approve` | Team / Admin | Submit and approve team project proposals |
| `POST/GET/PATCH` | `/api/projects(/:id)`, `/progress` | Team / Mentor / Admin / JWT | Initialize projects from approved proposals, list, update, and compute progress |
| `POST/GET/PATCH/DELETE` | `/api/projects/:id/milestones(/:milestoneId)` | Team / Mentor / Admin | Manage project milestones (blocks deletion of `COMPLETED` milestones) |
| `POST/GET/PATCH` | `/api/projects/:id/deliverables(/:deliverableId)` | Team / Mentor / Admin | Submit deliverable metadata and mentor/admin review |
| `POST/GET` | `/api/projects/:id/approvals` | Mentor / Admin | Submit project approval decisions (`APPROVED`, `REJECTED`, `NEEDS_REVISION`) |
| `POST/GET` | `/api/projects/:id/test-results` | Team / Mentor / Admin | Record and inspect project test runs (`TestOutcome`) |
| `POST/GET/PATCH` | `/api/projects/:id/implementation` | Lead / Mentor / Admin | Track real-world implementation (requires `APPROVED` `ProjectApproval`) |
| `GET` | `/api/notifications`, `/unread-count`, `/:id` | Bearer JWT | List user notifications, unread count, and single notification detail |
| `PATCH/DELETE` | `/api/notifications/:id/read`, `/read-all`, `/:id` | Bearer JWT (owner) | Mark single/all notifications as read or delete own notification |
| `GET` | `/api/analytics/overview`, `/challenges`, `/projects`, `/impact` | Bearer JWT (role-scoped) | Role-scoped KPI overview, challenge/project distributions, and impact summary |
| `GET` | `/api/analytics/government`, `/universities`, `/industry` | Role-restricted | Review workload/turnaround, university participation, and industry collaboration/funding metrics |

---

## 8. Database Models and Relationships

The Prisma schema (`backend/prisma/schema.prisma`) defines **39 models** and **21 enums**:

- **Users & RBAC**: `User`, `Role`, `UserRole`, `UserProfile`
- **Universities**: `University`, `UniversityDepartment`, `UniversityExpertise`, `UniversityMembership`, `UniversityMembershipExpertise`
- **Challenges**: `ChallengeCategory`, `Challenge`, `ChallengeLocation`, `ChallengeAttachment`, `Tag`, `ChallengeTag`
- **Government Review**: `ChallengeReview`, `ReviewComment`, `ChallengeStatusHistory`
- **AI Suggestions**: `AIClassification`, `AIDuplicateMatch`, `AIUniversityMatch`
- **Teams & Industry**: `ProjectTeam`, `TeamMember`, `TeamMentor`, `IndustryPartner`, `PartnerSupport`, `CollaborationRequest`
- **Proposals & Delivery**: `ProjectProposal`, `ProposalDocument`, `ProposalReview`, `Project`, `ProjectMilestone`, `ProjectDeliverable`, `ProjectApproval`, `ProjectTestResult`, `ProjectImplementation`
- **Cross-Cutting**: `Notification`, `Comment` (polymorphic target: challenge, proposal, or project), `AuditLog`

*(See [docs/database-design.md](database-design.md) for the full ER diagram and constraint details.)*

---

## 9. Environment Configuration Requirements

Variables defined in `.env.example` and validated by `backend/src/config/env.ts`:

| Variable | Required | Purpose |
|---|---|---|
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`, `DB_POOL_SIZE` | Yes | Supabase Shared Session Pooler connection |
| `DB_SSL_CA_PATH` | Prod only | Path to Supabase CA cert (defaults to `../infra/certs/prod-ca-2021.crt`) |
| `NODE_ENV`, `PORT` | Optional | Runtime mode (`development`/`test`/`production`) and backend port (`8081` local, `8080` in Docker) |
| `FRONTEND_PORT`, `BACKEND_PORT` | Optional | Host port bindings for Docker Compose (`5173`, `8081`) |
| `JWT_SECRET`, `JWT_ACCESS_TOKEN_TTL` | Yes | HS256 signing secret (32+ chars) and token TTL (default `15m`) |
| `ALLOWED_ORIGINS` | Yes | Comma-separated CORS origins (default `http://localhost:5173`) |
| `AI_SERVICE_BASE_URL`, `AI_SERVICE_TOKEN` | AI integration | FastAPI base URL (`http://127.0.0.1:8000` local, `http://ai-service:8000` Docker) and shared token |
| `GEMINI_API_KEY` | Future AI | Gemini API key for AI service |
| `SUPABASE_URL`, `SUPABASE_STORAGE_BUCKET`, `SUPABASE_SERVICE_ROLE_KEY` | Future Storage | Private Supabase Storage bucket for challenge/proposal attachments (server-side only) |

---

## 10. Docker Services and Ports

Defined in `infra/docker-compose.yml`:

| Service | Container Port | Host Binding | Healthcheck |
|---|---|---|---|
| `frontend` | `5173` (dev) / `80` (prod) | `127.0.0.1:${FRONTEND_PORT:-5173}:5173` | `fetch('http://127.0.0.1:5173')` |
| `backend` | `8080` | `127.0.0.1:${BACKEND_PORT:-8081}:8080` | `fetch('http://127.0.0.1:8080/api/health')` |
| `ai-service` | `8000` | Internal only (`expose: 8000`) | `urllib.request.urlopen('http://localhost:8000/health')` |

---

## 11. Known Issues and Blockers

1. **Missing Supabase CA Certificate (`infra/certs/prod-ca-2021.crt`)**:
   - **Unresolved.** `backend/src/config/database.ts` logs a warning and uses `rejectUnauthorized: false` in development. Production startup (`NODE_ENV=production`) will fail until `prod-ca-2021.crt` is placed in `infra/certs/`.
2. **Uncommitted Git Working Tree**:
   - The migration from Java Spring Boot to Node.js/Express/Prisma, plus Challenge Management and Frontend changes, are all unstaged/untracked in `git status`.
3. **Challenge Attachments Blocked on Supabase Storage Config**:
   - `SUPABASE_URL`, `SUPABASE_STORAGE_BUCKET`, and `SUPABASE_SERVICE_ROLE_KEY` are placeholders; upload/download endpoints are intentionally unimplemented.
4. **Minor Frontend Issues**:
   - `frontend/src/main.tsx` line 90 has a label typo: `<label>Postal code<input value={form.address} ... placeholder="Street address"/></label>`.
   - `frontend/src/main.tsx` lacks role-based routing/views (every logged-in user sees only the citizen challenge feed/submit view), and lacks edit/archive UI for `PATCH`/`DELETE /api/challenges/:id`.
5. **Backend `challenge.routes.ts` Architecture Note**:
   - `auth` follows `routes -> controllers -> services -> prisma`, whereas `challenge.routes.ts` places validation, business logic, and Prisma queries directly inside the route file. Future modules should extract or follow the `routes -> controllers -> services` pattern for maintainability.

---

## 12. Exact Recommended Next Development Task

**Current Phase: Module 17 Monitoring, Logging & System Demonstration Complete**

- QA defects resolved: mobile/tablet horizontal overflow (`frontend/src/style.css`), oversized JSON `413` error handling (`backend/src/middlewares/error-handler.ts`), and missing favicon `404` (`frontend/public/favicon.svg`, `frontend/index.html`).
- Production deployment prep (Module 16): `infra/docker-compose.prod.yml`, hardened `frontend/nginx.conf`, `infra/nginx/https.conf.example`, `docs/PRODUCTION_DEPLOYMENT_PLAN.md`, `docs/PRODUCTION_OPERATIONS.md`, and `docs/DEPLOYMENT_RUNBOOK.md`.
- Monitoring & observability (Module 17): structured JSON logging with redaction and `X-Request-Id` correlation (`backend`, `ai-service`), `GET /api/health/ready`, `PLATFORM_ADMIN`-only `/api/monitoring/overview` and `/api/monitoring/metrics` (JSON & Prometheus), `SystemMonitoringDashboard.tsx`, `ErrorBoundary.tsx`, cooldown-throttled alert events, `docs/MONITORING_AUDIT.md`, and `docs/PROJECT_DEMONSTRATION_GUIDE.md`.
- Public Landing, Role-Based Auth & 7 Role-Specific Dashboards: login-matched landing page (`/`), role-selected `/register` & `/login`, shared `DashboardLayout` + `RoleGuard`, 7 role-specific dashboards (`/dashboard/citizen`, `/dashboard/government`, `/dashboard/university`, `/dashboard/student`, `/dashboard/mentor`, `/dashboard/industry`, `/dashboard/admin`), and `PLATFORM_ADMIN` `/api/admin/users*` management (`docs/ROLE_DASHBOARD_MATRIX.md`, `docs/RBAC_PERMISSION_MATRIX.md`, `docs/DASHBOARD_IMPLEMENTATION_REPORT.md`).
- Remaining external blockers: download `infra/certs/prod-ca-2021.crt` from Supabase Dashboard, configure optional Supabase Storage credentials if needed, configure optional external alert transport, and approve a hosting provider/domain for public deployment.
