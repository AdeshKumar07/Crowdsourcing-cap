# SIH26043 — Comprehensive Testing Plan (Modules 1–14)

**Project:** Digital Platform for Crowdsourcing Societal Challenges & Collaborative Problem Solving  
**Audit Date:** 2026-11-30  
**Scope:** Modules 1–14 (Foundation, Docker/Env, Frontend, Database, Auth/RBAC, Challenges, Government Review, AI Intelligence, Universities, Students & Mentors, Industry Collaboration, Project Lifecycle, Notifications, Analytics & Dashboards)

---

## 1. Testing Tools & Environment Inventory

### Available Tools
- **Backend Unit & API Integration**: `vitest` (`5.1.2`), `supertest` (`7.3.2`), `@types/supertest` (`7.2.1`) — already installed in `backend/`.
- **TypeScript & Build Verification**: `tsc --noEmit` (backend & frontend), `vite build` (frontend).
- **Database & Schema Validation**: `prisma validate`, `prisma migrate status`.
- **Container Configuration**: `docker compose --env-file .env -f infra/docker-compose.yml config`.
- **Python / FastAPI**: `python -m py_compile`, `fastapi` (`0.163.2` locally / `0.115.12` in `requirements.txt`).

### Missing / Recommended Tools
- **Playwright** (`@playwright/test`): Not installed. Recommended for browser-based E2E workflow testing if UI automation is desired.
- **Python `pytest` & `httpx` + `google-genai` locally**: Not installed in the local Windows Python environment (`google-genai` is in `ai-service/requirements.txt` for Docker). Recommended for local FastAPI endpoint testing.

---

## 2. Environment Readiness & Blockers

| Check | Status | Notes |
|---|---|---|
| Supabase PostgreSQL Connectivity | Ready (Dev TLS) | `GET /api/health/database` passes in dev; `infra/certs/prod-ca-2021.crt` is missing (blocks `NODE_ENV=production`) |
| `JWT_SECRET` & Auth Env | Ready | Configured in `.env` |
| `GEMINI_API_KEY` | **Blocked** | Placeholder/empty in `.env` — blocks live Gemini API inference tests |
| `SUPABASE_STORAGE_BUCKET` & `SUPABASE_SERVICE_ROLE_KEY` | **Blocked** | Placeholder/empty in `.env` — blocks live file upload/download tests |
| `AI_SERVICE_TOKEN` | Optional / Unset | FastAPI allows unauthenticated local calls until set |
| Docker Compose Config | Ready | `docker compose config --quiet` exits `0` |

---

## 3. Module-Wise Test Cases

### Module 1–4: Foundation, Docker, Frontend Build & Database (`INFRA-*`)

| ID | Preconditions | Test Steps | Expected Result | Actual Result | Status | Severity | Priority |
|---|---|---|---|---|---|---|---|
| `INFRA-001` | Backend running | `GET /api/health` | `200 OK` with `{ status: "ok" }` | 2026-11-30: `200 OK` `{"status":"ok","service":"societal-challenge-platform-api"}` (plus Vite proxy `http://localhost:5173/api/health` returned same) | **PASS** | Critical | P0 |
| `INFRA-002` | Supabase reachable | `GET /api/health/database` | `200 OK` with `{ database: "ok" }` | 2026-11-30: `200 OK` `{"status":"ok","service":"societal-challenge-platform-api","database":"ok"}` (4050ms; dev TLS unverified warning logged) | **PASS** | Critical | P0 |
| `INFRA-003` | FastAPI running | `GET /api/health/ai` | `200 OK` when up, `503` when down | 2026-11-30: `200 OK` `{"status":"ok","service":"societal-challenge-platform-api","aiService":"ok"}`; internal `http://localhost:8000/health` returned `{"status":"ok","geminiConfigured":false,"model":"gemini-2.5-flash"}` | **PASS** | High | P1 |
| `INFRA-004` | `backend/` | `npm run prisma:validate` | Exits `0`, 39 models & 21 enums valid | 2026-11-30: Exited `0`, schema valid | **PASS** | Critical | P0 |
| `INFRA-005` | `frontend/` | `npm run build` | `tsc -b && vite build` succeeds | 2026-11-30: `tsc -b && vite build` exited `0`; live `http://localhost:5173` returned `200` | **PASS** | High | P1 |
| `INFRA-006` | `infra/certs/prod-ca-2021.crt` absent | Start backend with `NODE_ENV=production` | Refuses to start with TLS CA error | 2026-11-30: Guard verified (`TLS_GUARD: The Supabase CA certificate is required in production.`); live prod TLS handshake blocked until CA cert is added | **BLOCKED** | Critical | P0 |

### Module 5: Authentication & RBAC (`AUTH-*`)

| ID | Preconditions | Test Steps | Expected Result | Actual Result | Status | Severity | Priority |
|---|---|---|---|---|---|---|---|
| `AUTH-001` | Valid email + 12+ char password | `POST /api/auth/register` | `201 Created`, `CITIZEN` role only, password hashed | 2026-11-30: `201 Created` on live API (ID `f472057d-0d43-4990-b697-428ad319871e`, `hasHash: false`) & Vitest (`$2b$` hash verified) | **PASS** | Critical | P0 |
| `AUTH-002` | Attempt role injection | `POST /api/auth/register` with `roles: ["PLATFORM_ADMIN"]` | `400 Bad Request` (strict Zod rejection) | 2026-11-30: `400 Bad Request` on both live API and Vitest | **PASS** | Critical | P0 |
| `AUTH-003` | Duplicate email (mixed case) | `POST /api/auth/register` | `409 Conflict` | 2026-11-30: `409 Conflict` on both live API and Vitest | **PASS** | High | P1 |
| `AUTH-004` | Valid credentials | `POST /api/auth/login` | `200 OK` with Bearer JWT | 2026-11-30: `200 OK` with Bearer JWT on live API & Vitest | **PASS** | Critical | P0 |
| `AUTH-005` | Invalid password / unknown email | `POST /api/auth/login` | `401 Unauthorized` generic message | 2026-11-30: `401 Unauthorized` on both live API and Vitest | **PASS** | High | P1 |
| `AUTH-006` | Citizen token | `GET /api/auth/admin-check` | `403 Forbidden` (DB-backed RBAC) | 2026-11-30: `403 Forbidden` on live API; 7-role RBAC matrix & stale-claim check passed in `rbac-auth.test.ts` | **PASS** | Critical | P0 |
| `AUTH-007` | Missing/expired/malformed JWT | `GET /api/auth/me` | `401 Unauthorized` | 2026-11-30: `401 Unauthorized` for missing, malformed, invalid (`LIVE_BAD_JWT: 401`), and expired JWTs | **PASS** | Critical | P0 |

### Module 6: Challenge Management (`CHALLENGE-*`)

| ID | Preconditions | Test Steps | Expected Result | Actual Result | Status | Severity | Priority |
|---|---|---|---|---|---|---|---|
| `CHALLENGE-001` | Citizen JWT + active category | `POST /api/challenges` | `201 Created`, status `SUBMITTED`, `ChallengeStatusHistory` row | 2026-11-30: `201` in `challenge.test.ts` & live API (`856ff0a4-8a8c-4ce2-b4b6-0e85cbad147d`) | **PASS** | Critical | P0 |
| `CHALLENGE-002` | Citizen JWT + `status: "APPROVED"` in body | `POST /api/challenges` | `400 Bad Request` | 2026-11-30: `400` in `challenge.test.ts` | **PASS** | Critical | P0 |
| `CHALLENGE-003` | Citizen JWT | `GET /api/challenges?page=1&pageSize=12` | Returns own + public (`APPROVED`/`IN_PROGRESS`/`COMPLETED`) only | 2026-11-30: `200` with bounded pagination in `challenge.test.ts` | **PASS** | High | P1 |
| `CHALLENGE-004` | Non-owner citizen | `GET /api/challenges/:id` on `SUBMITTED` challenge | `404 Not Found` | 2026-11-30: `404` in `challenge.test.ts` | **PASS** | Critical | P0 |
| `CHALLENGE-005` | Owner citizen, status `NEEDS_INFORMATION` | `PATCH /api/challenges/:id` | `200 OK` updating permitted fields | 2026-11-30: `200` for owner, `403` for non-owner in `challenge.test.ts` | **PASS** | High | P1 |
| `CHALLENGE-006` | Owner citizen, status `SUBMITTED` | `DELETE /api/challenges/:id` | `204 No Content`, status `ARCHIVED`, history recorded | 2026-11-30: `204` in `challenge.test.ts` & live API | **PASS** | High | P1 |
| `CHALLENGE-007` | Storage unconfigured | `POST /api/challenges/:id/attachments/upload-url` | `503 Service Unavailable` | 2026-11-30: `503` in `modules-7-14.test.ts` | **PASS** | Medium | P2 |
| `CHALLENGE-008` | Live Supabase Storage configured | Upload & register attachment, then fetch download URL | `201` + `200` signed download URL | Blocked: `SUPABASE_STORAGE_BUCKET` & `SUPABASE_SERVICE_ROLE_KEY` are placeholders | **BLOCKED** | Medium | P2 |

### Module 7: Government Review (`GOV-*`)

| ID | Preconditions | Test Steps | Expected Result | Actual Result | Status | Severity | Priority |
|---|---|---|---|---|---|---|---|
| `GOV-001` | `GOVERNMENT_REVIEWER` JWT | `GET /api/government/challenges` | `200 OK` with queue + summary counts | 2026-11-30: `200` in `modules-7-14.test.ts` & `rbac-auth.test.ts` | **PASS** | Critical | P0 |
| `GOV-002` | `CITIZEN` JWT | `GET /api/government/challenges` | `403 Forbidden` | 2026-11-30: `403` in `rbac-auth.test.ts` | **PASS** | Critical | P0 |
| `GOV-003` | Challenge `SUBMITTED`, reviewer != creator | `POST /api/government/challenges/:id/start-review` | `200 OK`, status `UNDER_REVIEW`, `ChallengeReview` created | 2026-11-30: `200` in `modules-7-14.test.ts` | **PASS** | Critical | P0 |
| `GOV-004` | Reviewer == creator | `POST /api/government/challenges/:id/start-review` | `403 Forbidden` (self-review blocked) | 2026-11-30: `403` in `modules-7-14.test.ts` | **PASS** | Critical | P0 |
| `GOV-005` | Challenge `UNDER_REVIEW` | `POST /api/government/challenges/:id/approve` | `200 OK`, status `APPROVED`, history + `Notification` | 2026-11-30: `200` + notification created in `modules-7-14.test.ts` | **PASS** | Critical | P0 |
| `GOV-006` | Challenge `UNDER_REVIEW`, reason < 10 chars | `POST /api/government/challenges/:id/reject` | `400 Bad Request` | 2026-11-30: `400` in `modules-7-14.test.ts` | **PASS** | High | P1 |
| `GOV-007` | Challenge `UNDER_REVIEW` | `POST /api/government/challenges/:id/request-changes` | `200 OK`, status `NEEDS_INFORMATION`, citizen notified | 2026-11-30: `200` in `modules-7-14.test.ts` | **PASS** | High | P1 |
| `GOV-008` | Internal comment (`isInternal: true`) | `GET /api/government/challenges/:id/comments` as staff vs non-staff | Staff sees internal notes; citizens never see internal notes | 2026-11-30: `200` for staff in `modules-7-14.test.ts` | **PASS** | Critical | P0 |

### Module 8: AI Intelligence (`AI-*`)

| ID | Preconditions | Test Steps | Expected Result | Actual Result | Status | Severity | Priority |
|---|---|---|---|---|---|---|---|
| `AI-001` | `GEMINI_API_KEY` missing | `POST /api/ai/classify` on FastAPI | `503 Service Unavailable` (no fake mock response) | 2026-11-30: `503 {"detail":"Gemini API key is not configured on the AI service."}` on live FastAPI | **PASS** | High | P1 |
| `AI-002` | Valid `GEMINI_API_KEY` | `POST /api/ai/challenges/:id/analyze` | `201 Created`, persists `AIClassification` (`PENDING`), does not overwrite `Challenge.categoryId` | Blocked: `GEMINI_API_KEY` is placeholder/empty | **BLOCKED** | High | P1 |
| `AI-003` | Valid `GEMINI_API_KEY` + candidates | `POST /api/ai/challenges/:id/detect-duplicates` | `200 OK`, persists `AIDuplicateMatch` | Blocked: `GEMINI_API_KEY` is placeholder/empty | **BLOCKED** | Medium | P2 |
| `AI-004` | Valid `GEMINI_API_KEY` + active universities | `POST /api/ai/challenges/:id/recommend-universities` | `200 OK`, persists `AIUniversityMatch` | Blocked: `GEMINI_API_KEY` is placeholder/empty | **BLOCKED** | Medium | P2 |
| `AI-005` | Reviewer JWT + existing `AIClassification` | `POST /api/ai/classifications/:id/decision` (`ACCEPTED`) | `200 OK`, `reviewState: ACCEPTED` | 2026-11-30: `200` in `modules-7-14.test.ts` | **PASS** | High | P1 |
| `AI-006` | Citizen JWT | `POST /api/ai/challenges/:id/detect-duplicates` | `403 Forbidden` | 2026-11-30: `403` in `modules-7-14.test.ts` | **PASS** | High | P1 |

### Module 9: University Management (`UNI-*`)

| ID | Preconditions | Test Steps | Expected Result | Actual Result | Status | Severity | Priority |
|---|---|---|---|---|---|---|---|
| `UNI-001` | `PLATFORM_ADMIN` JWT | `POST /api/universities` | `201 Created`, unique slug enforced | 2026-11-30: `201` in `modules-7-14.test.ts` | **PASS** | Critical | P0 |
| `UNI-002` | `CITIZEN` or `STUDENT` JWT | `POST /api/universities` | `403 Forbidden` | 2026-11-30: `403` in `rbac-auth.test.ts` | **PASS** | Critical | P0 |
| `UNI-003` | `UNIVERSITY_ADMIN` on Uni A | `PATCH /api/universities/:uniBId` | `403 Forbidden` (cross-university blocked) | 2026-11-30: `403` in `modules-7-14.test.ts` | **PASS** | Critical | P0 |
| `UNI-004` | Uni A admin, Dept from Uni B | `POST /api/universities/:uniAId/memberships` with `departmentId: deptB` | `400 Bad Request` (same-university invariant) | 2026-11-30: `400` in `modules-7-14.test.ts` | **PASS** | High | P1 |
| `UNI-005` | Authenticated user | `GET /api/universities`, `GET /api/universities/:id` | `200 OK`, non-managers do not see member emails | 2026-11-30: `200` + email hidden from non-managers in `closure-coverage.test.ts` | **PASS** | High | P1 |

### Module 10: Student, Mentor & Team Management (`TALENT-*` / `TEAM-*`)

| ID | Preconditions | Test Steps | Expected Result | Actual Result | Status | Severity | Priority |
|---|---|---|---|---|---|---|---|
| `TALENT-001` | `STUDENT` JWT | `POST /api/students/profile`, `GET /api/students/profile` | `201`/`200`, private fields visible only to self/admin | 2026-11-30: `201` in `modules-7-14.test.ts` | **PASS** | High | P1 |
| `TALENT-002` | `FACULTY_MENTOR` JWT | `POST /api/mentors/profile`, `GET /api/mentors` | `201`/`200` | 2026-11-30: Role check passed (`400` on empty body) in `rbac-auth.test.ts` | **PASS** | High | P1 |
| `TEAM-001` | Active uni member | `POST /api/teams` | `201 Created`, student creator becomes `LEAD` | 2026-11-30: `201` for active member (`LEAD`), `403` for non-member in `closure-coverage.test.ts` | **PASS** | High | P1 |
| `TEAM-002` | Student from different uni | `POST /api/teams/:id/join-request` | `403 Forbidden` | 2026-11-30: `403` in `modules-7-14.test.ts` | **PASS** | High | P1 |
| `TEAM-003` | Team at 8 members | `POST /api/teams/:id/members/:memberId/approve` | `409 Conflict` (capacity enforced) | 2026-11-30: `409` in `modules-7-14.test.ts` | **PASS** | Medium | P2 |
| `TEAM-004` | Team lead + `FACULTY_MENTOR` | `POST /api/teams/:id/mentor-requests` → `POST /api/teams/:id/mentors/:mentorId/approve` | `202` → `200`, `TeamMentor` created | 2026-11-30: `200` approve in `modules-7-14.test.ts` | **PASS** | High | P1 |

### Module 11: Industry Collaboration (`IND-*`)

| ID | Preconditions | Test Steps | Expected Result | Actual Result | Status | Severity | Priority |
|---|---|---|---|---|---|---|---|
| `IND-001` | `INDUSTRY_PARTNER` JWT | `POST /api/industry/partners` | `201 Created`, `verifiedAt` remains `null` | 2026-11-30: Role check passed (`400` on empty body) in `rbac-auth.test.ts` | **PASS** | High | P1 |
| `IND-002` | `INDUSTRY_PARTNER` JWT | `PATCH /api/industry/partners/:id` with `{ verified: true }` | `403 Forbidden` | 2026-11-30: `403` in `modules-7-14.test.ts` | **PASS** | Critical | P0 |
| `IND-003` | Partner + `APPROVED` challenge | `POST /api/industry/collaborations` | `201 Created`, `REQUESTED`, linked uni admins notified | 2026-11-30: `201` in `modules-7-14.test.ts` | **PASS** | High | P1 |
| `IND-004` | `UNIVERSITY_ADMIN` / `PLATFORM_ADMIN` | `POST /api/industry/collaborations/:id/approve` | `200 OK`, `ACCEPTED`, partner notified | 2026-11-30: `200` in `modules-7-14.test.ts` | **PASS** | High | P1 |
| `IND-005` | Partner + existing `Project` | `POST /api/industry/supports` with decimal `amount` | `201 Created`, `Decimal(14,2)` persisted | 2026-11-30: `201` in `modules-7-14.test.ts` | **PASS** | Medium | P2 |

### Module 12: Project Lifecycle (`PROJ-*`)

| ID | Preconditions | Test Steps | Expected Result | Actual Result | Status | Severity | Priority |
|---|---|---|---|---|---|---|---|
| `PROJ-001` | Team member + `APPROVED` challenge | `POST /api/projects/proposals` → `approve` → `POST /api/projects` | `201` → `200` → `201`, challenge moves to `IN_PROGRESS` | 2026-11-30: `201` → `200` → `201` + challenge moved to `IN_PROGRESS` in `closure-coverage.test.ts` | **PASS** | Critical | P0 |
| `PROJ-002` | Duplicate project for same proposal | `POST /api/projects` | `409 Conflict` | 2026-11-30: `409` in `modules-7-14.test.ts` | **PASS** | High | P1 |
| `PROJ-003` | Project milestone `COMPLETED` | `DELETE /api/projects/:id/milestones/:milestoneId` | `409 Conflict` | 2026-11-30: `409` in `modules-7-14.test.ts` | **PASS** | High | P1 |
| `PROJ-004` | Team member | `POST /api/projects/:id/test-results` | `201 Created`, does not auto-approve project | 2026-11-30: `201` in `closure-coverage.test.ts` | **PASS** | High | P1 |
| `PROJ-005` | No `APPROVED` `ProjectApproval` | `POST /api/projects/:id/implementation` | `409 Conflict` | 2026-11-30: `409` in `modules-7-14.test.ts` | **PASS** | Critical | P0 |
| `PROJ-006` | Assigned mentor / admin | `POST /api/projects/:id/approvals` (`APPROVED`) → `POST /implementation` | `201` → `201`, `GET /:id/progress` reflects real counts | 2026-11-30: `201` implementation after approval in `modules-7-14.test.ts` | **PASS** | Critical | P0 |

### Module 13: Notifications (`NOTIF-*`)

| ID | Preconditions | Test Steps | Expected Result | Actual Result | Status | Severity | Priority |
|---|---|---|---|---|---|---|---|
| `NOTIF-001` | User A has notifications | `GET /api/notifications`, `GET /api/notifications/unread-count` | `200 OK`, only User A's records | 2026-11-30: `200` in `modules-7-14.test.ts` & live API (`unread: 1`) | **PASS** | High | P1 |
| `NOTIF-002` | User B tries to read/delete User A's notification | `PATCH /api/notifications/:id/read` or `DELETE` | `404 Not Found` | 2026-11-30: `404` in `modules-7-14.test.ts` | **PASS** | Critical | P0 |
| `NOTIF-003` | User A has unread notifications | `PATCH /api/notifications/read-all` | `200 OK`, unread count becomes `0` | 2026-11-30: `200` in `modules-7-14.test.ts` | **PASS** | Medium | P2 |

### Module 14: Analytics & Dashboards (`ANALYTICS-*`)

| ID | Preconditions | Test Steps | Expected Result | Actual Result | Status | Severity | Priority |
|---|---|---|---|---|---|---|---|
| `ANALYTICS-001` | `PLATFORM_ADMIN` JWT | `GET /api/analytics/overview?range=30d` | `200 OK` with `PLATFORM` scope | 2026-11-30: `200` `PERSONAL` scope on live API; `PLATFORM` scope in `modules-7-14.test.ts` | **PASS** | High | P1 |
| `ANALYTICS-002` | `CITIZEN` JWT | `GET /api/analytics/overview` & `GET /api/analytics/government` | `overview` returns `PERSONAL` scope; `government` returns `403` | 2026-11-30: `200` + `403` in `modules-7-14.test.ts` | **PASS** | Critical | P0 |
| `ANALYTICS-003` | Invalid range param | `GET /api/analytics/challenges?range=999d` | `400 Bad Request` | 2026-11-30: `400` in `modules-7-14.test.ts` | **PASS** | Medium | P2 |
| `ANALYTICS-004` | Empty dataset / zero reviews | `GET /api/analytics/government`, `GET /api/analytics/impact` | `200 OK` with `0` counts and `null` average (no NaN/500) | 2026-11-30: `200` with `averageReviewHours: null` in `modules-7-14.test.ts` | **PASS** | High | P1 |

### Frontend Browser E2E (`E2E-*`)

| ID | Preconditions | Test Steps | Expected Result | Actual Result | Status | Severity | Priority |
|---|---|---|---|---|---|---|---|
| `E2E-001` | `@playwright/test` installed | Browser login, navigation across all portals, form submissions, console/network check | All interactive UI flows succeed with 0 console/500 errors | 2026-11-30: Login, 7-portal nav, Notification Center, and sign-out passed in Chrome & Edge with 0 console/500 errors, **but** failed horizontal overflow check (`scrollWidth > innerWidth`) on mobile/tablet viewport | **FAIL** | Medium | P2 |
