# Societal Challenge Platform database design

## Architecture

The Node.js API uses Prisma Client with PostgreSQL's `public` schema in the external Supabase database. Database access stays server-side; Supabase Auth, Storage, Realtime, and other managed schemas are outside this application's Prisma schema. Upload records hold Storage bucket/path and file metadata only. They never hold file bytes.

The database migration is additive: it creates 39 application tables, 21 enums, indexes, foreign keys, domain checks, and the seven reference role rows. It does not alter or delete Supabase-managed schemas. The initial migration was prepared only after confirming that `public` contained no tables, views, sequences, custom types, or Prisma migration history.

## Entities

### Users and institutions

- `User` holds an email, password hash, account state, and lifecycle timestamps. Password hashing and authentication flows are application responsibilities; this schema does not implement registration or login.
- `Role` and `UserRole` implement the seven platform roles and allow multiple roles per user. The initial migration seeds the role catalog.
- `UserProfile` stores optional public/profile details separately from account credentials.
- `University` stores institutional identity and location. `UniversityDepartment` and `UniversityExpertise` are institution-scoped catalogs.
- `UniversityMembership` joins users to universities and optionally departments. `UniversityMembershipExpertise` associates a membership with institutional expertise areas.

### Challenges and review

- `ChallengeCategory` is a hierarchical category catalog. `Tag` and `ChallengeTag` provide many-to-many challenge tags.
- `Challenge` stores the submitted problem, source, current priority/status, category, creator, optional reviewer, and submission times.
- `ChallengeLocation` stores structured location fields and optional coordinates. `ChallengeAttachment` stores Storage metadata and a unique bucket/path; no binary data is stored in PostgreSQL.
- `ChallengeReview` records reviewer decisions; `ReviewComment` stores comments scoped to a review. `ChallengeStatusHistory` records each transition, actor, reason, and time.

### AI suggestions

- `AIClassification` stores suggested category/priority, confidence, model metadata, and a separate human review state and decision actor.
- `AIDuplicateMatch` stores a directional candidate match, similarity score, model metadata, and human review state.
- `AIUniversityMatch` stores suggested university matches, scores, model metadata, and human review state.

AI suggestions do not update the human-approved challenge category, priority, or status. An accepted/rejected state and reviewer fields keep the decision trail separate.

### Teams and industry collaboration

- `ProjectTeam`, `TeamMember`, and `TeamMentor` describe university teams, student membership, team roles, and faculty mentors.
- `IndustryPartner` connects a partner organization to its platform user account.
- `PartnerSupport` records project support, including optional funding as `Decimal(14,2)` with currency.
- `CollaborationRequest` links a partner's request to a challenge and records its support type and workflow state.

### Proposals and project delivery

- `ProjectProposal`, `ProposalDocument`, and `ProposalReview` store a team's proposal, document metadata, requested budget, and review decisions.
- `Project` is created from at most one proposal. `ProjectMilestone`, `ProjectDeliverable`, `ProjectApproval`, `ProjectTestResult`, and `ProjectImplementation` represent delivery, approval, test, and deployment records.
- Funding values use fixed-precision `Decimal` columns; currencies are stored separately as three-character codes.

### Communication and audit

- `Notification` belongs to a user and includes type, read time, and optional structured data.
- `Comment` is attached to exactly one challenge, proposal, or project.
- `AuditLog` stores an optional actor, action, entity reference, timestamp, and optional JSONB metadata. Entity references are intentionally polymorphic and are not foreign keys.

## Relationships and referential behavior

- User-to-role, challenge-to-tag, and membership-to-expertise are many-to-many through explicit join tables with composite primary keys.
- Challenges belong to a category and creator; an assigned reviewer is optional. Reviews, comments, status history, attachments, and AI records reference their parent entities.
- Teams belong to a university and may be associated with a challenge. Proposals join a team to a challenge; a proposal can produce at most one project.
- Core business records use restrictive deletion behavior to preserve review and delivery history. Owned join/detail records cascade where deleting their parent is appropriate. Optional actor/reviewer references use `SET NULL` for retained auditability.
- A department selected for a membership must belong to the same university as that membership. Enforce this invariant in the service layer when assigning departments.

## Constraints and indexes

- UUID primary keys are used throughout. Email, slugs, role codes, institution-scoped names, team/challenge proposal pairs, membership pairs, and Storage bucket/path pairs have unique constraints.
- Composite primary keys prevent duplicate user roles, team memberships, team mentors, challenge tags, and membership expertise links.
- The migration adds database checks for exactly one comment target, distinct duplicate-match challenges, AI scores/confidence in `[0,1]`, valid coordinate ranges/pairs, and nonnegative funding/budgets.
- Query indexes cover common status/priority/date queues, owner/reviewer lookups, parent-and-time activity feeds, category/location lookups, AI match ranking, unread notifications, and audit entity history.
- JSONB is limited to flexible external/model metadata and notification/test/audit payloads. Core searchable fields remain typed columns.

The SQL checks are written directly in the migration because Prisma's schema language does not currently represent these checks. Keep them when writing future migrations and review generated diffs for accidental removal.

## ER diagram

```mermaid
erDiagram
    USER ||--o| USER_PROFILE : profile
    USER ||--o{ USER_ROLE : assigned
    ROLE ||--o{ USER_ROLE : grants
    USER ||--o{ UNIVERSITY_MEMBERSHIP : joins
    UNIVERSITY ||--o{ UNIVERSITY_MEMBERSHIP : has
    UNIVERSITY ||--o{ UNIVERSITY_DEPARTMENT : organizes
    UNIVERSITY ||--o{ UNIVERSITY_EXPERTISE : catalogs
    UNIVERSITY_DEPARTMENT o|--o{ UNIVERSITY_MEMBERSHIP : department
    UNIVERSITY_MEMBERSHIP ||--o{ MEMBERSHIP_EXPERTISE : maps
    UNIVERSITY_EXPERTISE ||--o{ MEMBERSHIP_EXPERTISE : expertise

    CHALLENGE_CATEGORY ||--o{ CHALLENGE : classifies
    CHALLENGE_CATEGORY o|--o{ CHALLENGE_CATEGORY : parent
    USER ||--o{ CHALLENGE : creates
    USER o|--o{ CHALLENGE : reviews_assignment
    CHALLENGE ||--o| CHALLENGE_LOCATION : located_at
    CHALLENGE ||--o{ CHALLENGE_ATTACHMENT : has
    USER ||--o{ CHALLENGE_ATTACHMENT : uploads
    CHALLENGE ||--o{ CHALLENGE_TAG : tagged
    TAG ||--o{ CHALLENGE_TAG : labels
    CHALLENGE ||--o{ CHALLENGE_REVIEW : reviewed
    USER ||--o{ CHALLENGE_REVIEW : reviewer
    CHALLENGE_REVIEW ||--o{ REVIEW_COMMENT : comments
    USER ||--o{ REVIEW_COMMENT : authors
    CHALLENGE ||--o{ CHALLENGE_STATUS_HISTORY : transitions
    CHALLENGE ||--o{ AI_CLASSIFICATION : suggests
    CHALLENGE_CATEGORY o|--o{ AI_CLASSIFICATION : suggested_category
    CHALLENGE ||--o{ AI_DUPLICATE_MATCH : duplicate_source
    CHALLENGE ||--o{ AI_DUPLICATE_MATCH : duplicate_candidate
    CHALLENGE ||--o{ AI_UNIVERSITY_MATCH : university_suggestion
    UNIVERSITY ||--o{ AI_UNIVERSITY_MATCH : matched_university

    UNIVERSITY ||--o{ PROJECT_TEAM : hosts
    CHALLENGE o|--o{ PROJECT_TEAM : focus
    PROJECT_TEAM ||--o{ TEAM_MEMBER : includes
    USER ||--o{ TEAM_MEMBER : participates
    PROJECT_TEAM ||--o{ TEAM_MENTOR : mentored_by
    USER ||--o{ TEAM_MENTOR : mentors
    USER ||--o| INDUSTRY_PARTNER : partner_profile
    INDUSTRY_PARTNER ||--o{ PARTNER_SUPPORT : contributes
    INDUSTRY_PARTNER ||--o{ COLLABORATION_REQUEST : requests
    CHALLENGE ||--o{ COLLABORATION_REQUEST : receives

    PROJECT_TEAM ||--o{ PROJECT_PROPOSAL : submits
    CHALLENGE ||--o{ PROJECT_PROPOSAL : addresses
    PROJECT_PROPOSAL ||--o{ PROPOSAL_DOCUMENT : includes
    PROJECT_PROPOSAL ||--o{ PROPOSAL_REVIEW : reviewed
    USER ||--o{ PROPOSAL_REVIEW : reviewer
    PROJECT_PROPOSAL ||--o| PROJECT : becomes
    PROJECT ||--o{ PROJECT_MILESTONE : tracks
    PROJECT ||--o{ PROJECT_DELIVERABLE : receives
    PROJECT_MILESTONE o|--o{ PROJECT_DELIVERABLE : milestone
    PROJECT ||--o{ PROJECT_APPROVAL : approvals
    PROJECT ||--o{ PROJECT_TEST_RESULT : tests
    PROJECT_MILESTONE o|--o{ PROJECT_TEST_RESULT : tested_at
    PROJECT ||--o| PROJECT_IMPLEMENTATION : implemented_as
    PROJECT ||--o{ PARTNER_SUPPORT : supported

    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ COMMENT : authors
    CHALLENGE o|--o{ COMMENT : discussion
    PROJECT_PROPOSAL o|--o{ COMMENT : discussion
    PROJECT o|--o{ COMMENT : discussion
    USER o|--o{ AUDIT_LOG : acts
```

## Migration workflow

Run commands from `backend/`:

```powershell
npm ci
npm run prisma:validate
npm run prisma:generate
npx prisma migrate status --schema prisma/schema.prisma
npx prisma migrate deploy --schema prisma/schema.prisma
```

Create future migration files against a disposable/local PostgreSQL development database, review the SQL, then use `prisma migrate deploy` to apply reviewed migrations to Supabase. Do not use `migrate reset` or `db push`. Take a Supabase backup before production changes. The initial migration is transactional and contains only `CREATE`, `ALTER ... ADD CONSTRAINT`, and reference-role inserts; it contains no table drops, truncation, or data deletion.
