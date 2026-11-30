# SIH26043 — Complete Project Demonstration Guide

**Project:** Digital Platform for Crowdsourcing Societal Challenges & Collaborative Problem Solving  
**Audience:** Evaluators, Stakeholders, QA & Engineering Reviewers

---

## 1. Pre-Demo Checklist

1. Ensure `.env` is configured locally (never share or display `.env` contents during a demo).
2. Start the stack (development Compose or production Compose with `infra/certs/prod-ca-2021.crt`):
   ```bash
   docker compose --env-file .env -f infra/docker-compose.yml up -d
   ```
3. Verify health before presenting:
   - `GET /api/health` → `200 OK`
   - `GET /api/health/ready` → `200 OK` (`status: "ready"`)
   - `GET /api/health/database` → `200 OK`
   - `GET /api/health/ai` → `200 OK`

---

## 2. Demo Accounts (Synthetic — Set Passwords Locally via Seed/Registration)

| Role | Purpose in Demo | How to Provision |
|---|---|---|
| `CITIZEN` | Register, login, submit challenge, track status & notifications | Public registration (`POST /api/auth/register`) |
| `GOVERNMENT_REVIEWER` | Review queue, start review, approve/request changes, AI insights | Assigned by `PLATFORM_ADMIN` in database |
| `UNIVERSITY_COORDINATOR` | Manage university profile, approve students, create teams | Assigned by `PLATFORM_ADMIN` in database |
| `STUDENT` | Request university membership, join teams, submit proposals/milestones | Assigned by `PLATFORM_ADMIN` in database |
| `FACULTY_MENTOR` | Mentor profile, supervise teams, review deliverables | Assigned by `PLATFORM_ADMIN` in database |
| `INDUSTRY_PARTNER` | Register partner org, propose collaborations & funding/mentorship support | Assigned by `PLATFORM_ADMIN` in database |
| `PLATFORM_ADMIN` | Analytics overview, **System Monitoring Dashboard** | Assigned by `PLATFORM_ADMIN` in database |

*(Never hardcode or commit real passwords or API keys in documentation.)*

---

## 3. End-to-End 15-Step Demonstration Workflow

1. **Citizen Registration & Login**:
   - Open the web app → **Create account** (`POST /api/auth/register`) → Sign in (`POST /api/auth/login`).
   - *Expected*: JWT issued; `CITIZEN` lands on Challenge Commons (no `Review Queue` or `Monitoring` tabs).
2. **Submit a Societal Challenge**:
   - Fill synthetic challenge: Title `"Ward 7 Monsoon Drainage Blockage"`, Category `"Infrastructure"`, Location `"Pune, Maharashtra"`, Urgency `"HIGH"`.
   - *Expected*: `POST /api/challenges` returns `201 Created`; challenge appears in **My Challenges** with `SUBMITTED` status.
3. **Government Reviewer Dashboard**:
   - Sign in as `GOVERNMENT_REVIEWER` → open **Review Queue** (`GET /api/government/challenges`).
   - *Expected*: Pending challenge appears in the queue.
4. **AI Classification & Priority Recommendations**:
   - Open challenge detail → trigger AI analysis (`POST /api/ai/challenges/:id/classify`, `POST /api/ai/challenges/:id/prioritize`, `POST /api/ai/challenges/:id/detect-duplicates`).
   - *Expected*: Suggested category, confidence score, priority recommendation, and duplicate check rendered; reviewer can accept/reject AI classification (`POST /api/ai/classifications/:id/decision`).
5. **Challenge Review & Approval**:
   - Click **Start Review** (`POST /api/government/challenges/:id/start-review`) → add internal/public comment (`POST /api/government/challenges/:id/comments`) → **Approve** (`POST /api/government/challenges/:id/approve`).
   - *Expected*: Challenge moves to `APPROVED` and becomes publicly visible; citizen receives a notification.
6. **University Discovery & Matching**:
   - Trigger AI university recommendation (`POST /api/ai/challenges/:id/recommend-universities`) and open **Universities** (`GET /api/universities`).
   - *Expected*: Relevant universities and capabilities listed.
7. **Student Membership Request**:
   - Sign in as `STUDENT` → **Students** portal → create/update student profile (`POST /api/students/profile`) and request university membership; `UNIVERSITY_COORDINATOR` approves (`PATCH /api/universities/:id/members/:memberId`).
8. **Mentor Management**:
   - Sign in as `FACULTY_MENTOR` → **Mentors** portal → create/update mentor profile (`POST /api/mentors/profile`).
9. **Team Creation & Participation**:
   - Open **Teams** → create team (`POST /api/teams`) linked to the approved challenge and university; add student members & faculty mentor (`POST /api/teams/:id/members`).
10. **Industry Collaboration**:
    - Sign in as `INDUSTRY_PARTNER` → **Industry** portal → register partner (`POST /api/industry/partners`) and submit collaboration request (`POST /api/industry/collaborations`); team/university accepts and records support (`POST /api/industry/collaborations/:id/supports`).
11. **Project Proposal Submission**:
    - Team submits proposal (`POST /api/projects/proposals`) for the approved challenge.
12. **Project Approval & Lifecycle**:
    - Reviewer/Admin approves proposal (`POST /api/projects/proposals/:id/approve`) → initializes active Project (`IN_PROGRESS`) → add milestones (`POST /api/projects/:id/milestones`), deliverables (`POST /api/projects/:id/deliverables`), and implementation record (`POST /api/projects/:id/implementation`).
13. **Notifications**:
    - Click the header **Bell** (`GET /api/notifications`, `GET /api/notifications/unread-count`) → mark read (`PATCH /api/notifications/:id/read`) or navigate directly to the linked challenge/project.
14. **Analytics Dashboards**:
    - Open **Analytics** (`GET /api/analytics/overview`, `/challenges`, `/projects`, `/industry`, `/impact`, `/government`).
    - *Expected*: Live charts populated from Supabase PostgreSQL.
15. **System Monitoring Dashboard**:
    - Sign in as `PLATFORM_ADMIN` → open **Monitoring** (`GET /api/monitoring/overview`).
    - *Expected*: Displays overall status, Frontend/Backend/Database/AI/Storage statuses, HTTP request totals, error rate, average latency, DB pool stats, recent events/errors, and last check timestamp.

---

## 4. Demo Recovery Steps

- **AI Service unresponsive (`GET /api/health/ai` → `503`)**:
  - Restart only `ai-service`: `docker compose -f infra/docker-compose.yml restart ai-service`.
- **Database timeout / pool stall**:
  - Check `GET /api/health/database`; verify internet/Supabase pooler reachability and restart `backend` if needed.
- **Auth rate-limit (`429`) during rapid role-switching**:
  - Wait for the 15-minute window or restart `backend` in local demo mode.
