# SIH26043 — Final QA Report & Sign-Off (Modules 1–14)

**Project:** Digital Platform for Crowdsourcing Societal Challenges & Collaborative Problem Solving  
**Date:** 2026-11-30  
**Classification:** **QA Complete with Limitations**

---

## 1. Executive Summary

All planned testing phases (Infrastructure, Authentication & RBAC, Backend API Integration across Modules 6–14, Security Deep Checks, Performance Benchmarking, Recovery/Reliability, Playwright Browser E2E on Chrome & Edge, and Full Regression) have been executed against the SIH26043 platform.

- **0 Critical or High application defects** were found.
- **2 non-critical application defects** were identified (1 Medium responsive horizontal overflow on mobile/tablet viewports; 1 Low oversized JSON body returning `500` instead of `413`).
- **5 external-configuration tests** remain `BLOCKED` due to missing external credentials/certificates (`GEMINI_API_KEY`, `SUPABASE_STORAGE_BUCKET`/`SUPABASE_SERVICE_ROLE_KEY`, `infra/certs/prod-ca-2021.crt`).

---

## 2. Final Test Case Counts (65 Total)

| Status | Count | Test IDs |
|---|---:|---|
| **Passed** | **59** | `INFRA-001..005`, `AUTH-001..007`, `CHALLENGE-001..007`, `GOV-001..008`, `AI-001`, `AI-005..006`, `UNI-001..005`, `TALENT-001..002`, `TEAM-001..004`, `IND-001..005`, `PROJ-001..006`, `NOTIF-001..003`, `ANALYTICS-001..004` |
| **Failed** | **1** | `E2E-001` (Playwright responsive horizontal overflow check on mobile/tablet) |
| **Blocked** | **5** | `INFRA-006` (missing `prod-ca-2021.crt`), `CHALLENGE-008` (missing Supabase Storage creds), `AI-002..004` (missing `GEMINI_API_KEY`) |
| **Not Executed** | **0** | — |

---

## 3. Module-Wise Testing Results

- **Modules 1–4 (Infra, Docker, Frontend Build, Prisma)**: 5/6 Passed (`INFRA-006` blocked on `prod-ca-2021.crt`; production guard verified).
- **Module 5 (Auth & RBAC)**: 7/7 Passed (including 7-role RBAC matrix & stale JWT rejection).
- **Module 6 (Challenge Management)**: 7/8 Passed (`CHALLENGE-008` blocked on Supabase Storage).
- **Module 7 (Government Review)**: 8/8 Passed.
- **Module 8 (AI Intelligence)**: 3/6 Passed (`AI-002..004` blocked on `GEMINI_API_KEY`).
- **Module 9 (University Management)**: 5/5 Passed.
- **Module 10 (Student, Mentor & Teams)**: 6/6 Passed.
- **Module 11 (Industry Collaboration)**: 5/5 Passed.
- **Module 12 (Project Lifecycle)**: 6/6 Passed.
- **Module 13 (Notifications)**: 3/3 Passed.
- **Module 14 (Analytics & Dashboards)**: 4/4 Passed.
- **Browser E2E (`E2E-001`)**: Failed on mobile/tablet horizontal overflow (`0` console errors, `0` HTTP 500s).

---

## 4. Authentication & Security Assessment

- **HTTP Security Headers**: `x-powered-by` disabled; `x-content-type-options: nosniff`; `x-frame-options: SAMEORIGIN`; `ratelimit-policy: "100-in-15min"`; disallowed CORS origin (`http://evil.example`) receives `access-control-allow-origin: null`.
- **SQL Injection / Input Validation**: `GET /api/challenges?search=' OR 1=1 --` safely parameterized via Prisma (`200 OK`); invalid UUIDs and extra fields rejected (`400 Bad Request`).
- **Oversized Payload Finding (Low)**: `POST /api/auth/login` with a ~1.2 MB JSON body (> `1mb` limit) returned `500` instead of `413` because `error-handler.ts` does not explicitly handle `entity.too.large`.

---

## 5. API Integration & Regression Results

- **Backend Vitest + Supertest (`npx vitest run`)**: **6 test files, 30/30 tests passed** (`health.test.ts`, `auth.test.ts`, `challenge.test.ts`, `rbac-auth.test.ts`, `modules-7-14.test.ts`, `closure-coverage.test.ts`).
- **Backend TypeScript & Prisma**: `npx tsc --noEmit` and `npm run prisma:validate` exited `0`.
- **Frontend Build**: `tsc -b && vite build` exited `0` (`dist/assets/index-Dp_SumEd.js` 309.54 kB / 84.34 kB gzip; `dist/assets/index-BeFRn458.css` 16.02 kB / 4.63 kB gzip).
- **AI Service**: `python -m py_compile` exited `0`; `/health` returned `200 OK`.

---

## 6. Frontend & Browser Testing Results

- Tested in **Google Chrome** and **Microsoft Edge** via `@playwright/test` (`frontend/tests/e2e.spec.ts`):
  - Login, role-based navigation (no `Review Queue` for `CITIZEN`), all 7 portals (`Universities`, `Students`, `Mentors`, `Teams`, `Industry`, `Projects`, `Analytics`), `Notification center`, and sign-out succeeded with **0 console errors** and **0 HTTP 500 responses**.
  - **Defect (`E2E-001`, Medium)**: `document.documentElement.scrollWidth > window.innerWidth + 2` triggered on smaller viewports (mobile/tablet), caused by horizontal overflow in the navigation/layout.

---

## 7. Performance Observations (Live `http://localhost:8081` → Supabase `aws-0-ap-northeast-2`)

| Endpoint | Status | Avg (ms) | Max (ms) |
|---|---|---:|---:|
| `GET /api/health` | 200 | 14 | 21 |
| `GET /api/health/database` | 200 | 221 | 225 |
| `GET /api/notifications` | 200 | 743 | 807 |
| `GET /api/analytics/overview?range=30d` | 200 | 1040 | 1293 |
| `GET /api/universities` | 200 | 1365 | 1434 |
| `GET /api/projects` | 200 | 1677 | 1835 |
| `GET /api/challenges?page=1&pageSize=12` | 200 | 1916 | 2046 |
| `POST /api/auth/login` (1 sample, bcrypt 12 rounds) | 200 | 6135 | 6135 |

*Note*: Latencies above ~200ms are dominated by cross-region network RTT from local Docker to Supabase (`aws-0-ap-northeast-2`). Prisma schema has appropriate indexes on foreign keys, status/date queues, and `userId/readAt/createdAt`.

---

## 8. Recovery & Reliability Results

- Stopped `crowdsourcing-ai-service-1` → `GET /api/health/ai` returned `503` cleanly without crashing the backend.
- Restarted `crowdsourcing-ai-service-1` → `GET /api/health/ai` recovered to `200` (`{"status":"ok","service":"societal-challenge-platform-api","aiService":"ok"}`).

---

## 9. Defects & Remaining Configuration Requirements

### Application Defects
1. **Medium — Mobile/Tablet Horizontal Overflow (`E2E-001`)**: `frontend/src/style.css` topbar/grid overflows horizontally at narrow viewports. Fix: add `flex-wrap: wrap` / responsive overflow handling on `.topbar nav` and `.charts-grid` / `.stats-grid`.
2. **Low — Oversized JSON Payload Returns `500` instead of `413`**: `backend/src/middlewares/error-handler.ts` should check `error.type === "entity.too.large"` and return HTTP `413`.

### External Configuration Requirements (Not Application Bugs)
1. **Production TLS CA**: Place `prod-ca-2021.crt` in `infra/certs/` before running `NODE_ENV=production`.
2. **Gemini API**: Configure `GEMINI_API_KEY` in `.env` for live AI inference (`AI-002..004`).
3. **Supabase Storage**: Configure `SUPABASE_URL`, `SUPABASE_STORAGE_BUCKET` (private), and `SUPABASE_SERVICE_ROLE_KEY` in `.env` for live file uploads (`CHALLENGE-008`).

---

## 10. Overall QA Sign-Off

**QA Complete with Limitations** — All 65 test cases in `docs/TESTING_PLAN.md` have been executed or explicitly classified (59 Passed, 1 Failed, 5 Blocked by external credentials/CA cert, 0 Not Executed). The platform is ready for defect remediation (the 2 minor issues above), external secret/CA configuration, and subsequent deployment preparation.
