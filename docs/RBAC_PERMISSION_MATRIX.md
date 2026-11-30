# SIH26043 — RBAC Permission Matrix

| Endpoint / Route Group | Auth Middleware | Allowed Roles / Scope |
|---|---|---|
| `POST /api/auth/register` | Public (rate-limited) | `CITIZEN`, `STUDENT`, `FACULTY_MENTOR`, `UNIVERSITY_ADMIN`, `GOVERNMENT_REVIEWER` (`PENDING_APPROVAL` / `SUSPENDED`), `INDUSTRY_PARTNER`; `PLATFORM_ADMIN` blocked (`400`) |
| `POST /api/auth/login` | Public (rate-limited) | Password + `ACTIVE` status + requested `role` verified against DB roles; JWT signed with DB roles |
| `GET /api/challenges` | `authenticate` | Public (`APPROVED`/`IN_PROGRESS`/`COMPLETED`) + own challenges; staff (`GOVERNMENT_REVIEWER`, `PLATFORM_ADMIN`) see all |
| `POST /api/challenges` | `authenticate` + `authorizeRoles` | `CITIZEN` |
| `GET/POST /api/government/*` | `authenticate` + `authorizeRoles` | `GOVERNMENT_REVIEWER`, `PLATFORM_ADMIN` (with self-review conflict-of-interest block) |
| `GET/POST/PATCH /api/universities/*` | `authenticate` + ownership/role checks | Public directory read; institution/member management scoped to `UNIVERSITY_ADMIN` / `PLATFORM_ADMIN` |
| `POST/PATCH /api/students/*` | `authenticate` + ownership | `STUDENT` (own profile) |
| `POST/PATCH /api/mentors/*` | `authenticate` + ownership | `FACULTY_MENTOR` (own profile) |
| `GET/POST/PATCH /api/teams/*` | `authenticate` + membership checks | Active university members / team leads / mentors |
| `GET/POST/PATCH /api/industry/*` | `authenticate` + partner checks | `INDUSTRY_PARTNER` / `PLATFORM_ADMIN` |
| `GET/POST/PATCH /api/projects/*` | `authenticate` + team/reviewer/admin scope | Team members, mentors, reviewers, `PLATFORM_ADMIN` |
| `GET/PATCH /api/notifications/*` | `authenticate` + `userId` ownership | Authenticated user's own notifications only |
| `GET /api/analytics/government` | `authenticate` + role check | `GOVERNMENT_REVIEWER`, `PLATFORM_ADMIN` |
| `GET /api/monitoring/*` | `authenticate` + `authorizeRoles("PLATFORM_ADMIN")` | `PLATFORM_ADMIN` only |
| `GET/PATCH /api/admin/users*` | `authenticate` + `authorizeRoles("PLATFORM_ADMIN")` | `PLATFORM_ADMIN` only (self-suspension & self-demotion blocked) |
