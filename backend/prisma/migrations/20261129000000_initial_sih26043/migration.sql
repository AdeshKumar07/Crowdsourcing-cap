BEGIN;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "AppRoleCode" AS ENUM ('CITIZEN', 'GOVERNMENT_REVIEWER', 'UNIVERSITY_ADMIN', 'STUDENT', 'FACULTY_MENTOR', 'INDUSTRY_PARTNER', 'PLATFORM_ADMIN');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'DEACTIVATED');

-- CreateEnum
CREATE TYPE "UniversityMembershipRole" AS ENUM ('STUDENT', 'FACULTY', 'ADMINISTRATOR', 'STAFF', 'RESEARCHER');

-- CreateEnum
CREATE TYPE "SubmissionSource" AS ENUM ('CITIZEN', 'GOVERNMENT', 'UNIVERSITY', 'INDUSTRY', 'PLATFORM', 'OTHER');

-- CreateEnum
CREATE TYPE "ChallengePriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "ChallengeStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'NEEDS_INFORMATION', 'APPROVED', 'REJECTED', 'IN_PROGRESS', 'COMPLETED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ReviewDecision" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'NEEDS_INFORMATION');

-- CreateEnum
CREATE TYPE "AIReviewState" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "TeamStatus" AS ENUM ('FORMING', 'ACTIVE', 'INACTIVE', 'DISBANDED');

-- CreateEnum
CREATE TYPE "TeamMemberRole" AS ENUM ('LEAD', 'MEMBER');

-- CreateEnum
CREATE TYPE "IndustrySupportType" AS ENUM ('MENTORING', 'FUNDING', 'EQUIPMENT', 'DATA', 'TECHNICAL_ASSISTANCE', 'OTHER');

-- CreateEnum
CREATE TYPE "CollaborationStatus" AS ENUM ('REQUESTED', 'UNDER_REVIEW', 'ACCEPTED', 'DECLINED', 'WITHDRAWN', 'COMPLETED');

-- CreateEnum
CREATE TYPE "ProposalStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'NEEDS_REVISION', 'APPROVED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "ProposalReviewDecision" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'NEEDS_REVISION');

-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('PLANNED', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "MilestoneStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'BLOCKED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "DeliverableStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'ACCEPTED', 'NEEDS_REVISION', 'REJECTED');

-- CreateEnum
CREATE TYPE "ProjectApprovalDecision" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'NEEDS_REVISION');

-- CreateEnum
CREATE TYPE "TestOutcome" AS ENUM ('NOT_RUN', 'PASSED', 'FAILED', 'BLOCKED');

-- CreateEnum
CREATE TYPE "ImplementationStatus" AS ENUM ('PLANNED', 'APPROVED', 'IN_PROGRESS', 'PAUSED', 'IMPLEMENTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('CHALLENGE_UPDATE', 'REVIEW_UPDATE', 'TEAM_INVITATION', 'PROPOSAL_UPDATE', 'PROJECT_UPDATE', 'COLLABORATION_UPDATE', 'SYSTEM');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "passwordHash" VARCHAR(255) NOT NULL,
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "emailVerifiedAt" TIMESTAMPTZ(6),
    "lastLoginAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Role" (
    "id" UUID NOT NULL,
    "code" "AppRoleCode" NOT NULL,
    "description" VARCHAR(240) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserRole" (
    "userId" UUID NOT NULL,
    "roleId" UUID NOT NULL,
    "assignedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserRole_pkey" PRIMARY KEY ("userId","roleId")
);

-- CreateTable
CREATE TABLE "UserProfile" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "displayName" VARCHAR(160) NOT NULL,
    "bio" TEXT,
    "phone" VARCHAR(40),
    "country" VARCHAR(100),
    "region" VARCHAR(120),
    "city" VARCHAR(120),
    "websiteUrl" VARCHAR(2048),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "UserProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "University" (
    "id" UUID NOT NULL,
    "name" VARCHAR(240) NOT NULL,
    "slug" VARCHAR(180) NOT NULL,
    "acronym" VARCHAR(32),
    "description" TEXT,
    "websiteUrl" VARCHAR(2048),
    "country" VARCHAR(100) NOT NULL,
    "region" VARCHAR(120),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "University_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UniversityDepartment" (
    "id" UUID NOT NULL,
    "universityId" UUID NOT NULL,
    "name" VARCHAR(180) NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "UniversityDepartment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UniversityExpertise" (
    "id" UUID NOT NULL,
    "universityId" UUID NOT NULL,
    "name" VARCHAR(180) NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UniversityExpertise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UniversityMembership" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "universityId" UUID NOT NULL,
    "departmentId" UUID,
    "role" "UniversityMembershipRole" NOT NULL,
    "title" VARCHAR(160),
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "joinedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" TIMESTAMPTZ(6),

    CONSTRAINT "UniversityMembership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UniversityMembershipExpertise" (
    "membershipId" UUID NOT NULL,
    "expertiseId" UUID NOT NULL,

    CONSTRAINT "UniversityMembershipExpertise_pkey" PRIMARY KEY ("membershipId","expertiseId")
);

-- CreateTable
CREATE TABLE "ChallengeCategory" (
    "id" UUID NOT NULL,
    "name" VARCHAR(140) NOT NULL,
    "slug" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "parentId" UUID,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ChallengeCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Challenge" (
    "id" UUID NOT NULL,
    "title" VARCHAR(240) NOT NULL,
    "description" TEXT NOT NULL,
    "source" "SubmissionSource" NOT NULL,
    "priority" "ChallengePriority" NOT NULL DEFAULT 'MEDIUM',
    "status" "ChallengeStatus" NOT NULL DEFAULT 'DRAFT',
    "categoryId" UUID NOT NULL,
    "creatorId" UUID NOT NULL,
    "assignedReviewerId" UUID,
    "submittedAt" TIMESTAMPTZ(6),
    "externalReference" VARCHAR(200),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Challenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChallengeAttachment" (
    "id" UUID NOT NULL,
    "challengeId" UUID NOT NULL,
    "uploadedById" UUID NOT NULL,
    "fileName" VARCHAR(255) NOT NULL,
    "storageBucket" VARCHAR(120) NOT NULL,
    "storagePath" VARCHAR(1024) NOT NULL,
    "mediaType" VARCHAR(160) NOT NULL,
    "sizeBytes" BIGINT NOT NULL,
    "checksum" VARCHAR(128),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChallengeAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChallengeLocation" (
    "id" UUID NOT NULL,
    "challengeId" UUID NOT NULL,
    "address" VARCHAR(240),
    "city" VARCHAR(120),
    "region" VARCHAR(120),
    "country" VARCHAR(100) NOT NULL,
    "postalCode" VARCHAR(32),
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "metadata" JSONB,

    CONSTRAINT "ChallengeLocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChallengeTag" (
    "challengeId" UUID NOT NULL,
    "tagId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChallengeTag_pkey" PRIMARY KEY ("challengeId","tagId")
);

-- CreateTable
CREATE TABLE "Tag" (
    "id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Tag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChallengeReview" (
    "id" UUID NOT NULL,
    "challengeId" UUID NOT NULL,
    "reviewerId" UUID NOT NULL,
    "decision" "ReviewDecision" NOT NULL DEFAULT 'PENDING',
    "summary" TEXT,
    "reviewedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ChallengeReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReviewComment" (
    "id" UUID NOT NULL,
    "reviewId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReviewComment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChallengeStatusHistory" (
    "id" UUID NOT NULL,
    "challengeId" UUID NOT NULL,
    "fromStatus" "ChallengeStatus",
    "toStatus" "ChallengeStatus" NOT NULL,
    "changedById" UUID,
    "reason" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChallengeStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIClassification" (
    "id" UUID NOT NULL,
    "challengeId" UUID NOT NULL,
    "suggestedCategoryId" UUID,
    "suggestedCategory" VARCHAR(180) NOT NULL,
    "suggestedPriority" "ChallengePriority",
    "confidence" DECIMAL(5,4),
    "modelName" VARCHAR(120) NOT NULL,
    "modelVersion" VARCHAR(80),
    "explanation" TEXT,
    "metadata" JSONB,
    "reviewState" "AIReviewState" NOT NULL DEFAULT 'PENDING',
    "decidedById" UUID,
    "decidedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AIClassification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIDuplicateMatch" (
    "id" UUID NOT NULL,
    "sourceChallengeId" UUID NOT NULL,
    "candidateChallengeId" UUID NOT NULL,
    "similarityScore" DECIMAL(5,4) NOT NULL,
    "modelName" VARCHAR(120) NOT NULL,
    "modelVersion" VARCHAR(80),
    "reviewState" "AIReviewState" NOT NULL DEFAULT 'PENDING',
    "reviewedById" UUID,
    "reviewedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AIDuplicateMatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIUniversityMatch" (
    "id" UUID NOT NULL,
    "challengeId" UUID NOT NULL,
    "universityId" UUID NOT NULL,
    "score" DECIMAL(5,4) NOT NULL,
    "modelName" VARCHAR(120) NOT NULL,
    "modelVersion" VARCHAR(80),
    "rationale" TEXT,
    "reviewState" "AIReviewState" NOT NULL DEFAULT 'PENDING',
    "reviewedById" UUID,
    "reviewedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AIUniversityMatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectTeam" (
    "id" UUID NOT NULL,
    "name" VARCHAR(180) NOT NULL,
    "universityId" UUID NOT NULL,
    "challengeId" UUID,
    "status" "TeamStatus" NOT NULL DEFAULT 'FORMING',
    "description" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ProjectTeam_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamMember" (
    "teamId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "role" "TeamMemberRole" NOT NULL DEFAULT 'MEMBER',
    "joinedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" TIMESTAMPTZ(6),

    CONSTRAINT "TeamMember_pkey" PRIMARY KEY ("teamId","userId")
);

-- CreateTable
CREATE TABLE "TeamMentor" (
    "teamId" UUID NOT NULL,
    "mentorId" UUID NOT NULL,
    "assignedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeamMentor_pkey" PRIMARY KEY ("teamId","mentorId")
);

-- CreateTable
CREATE TABLE "IndustryPartner" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "organizationName" VARCHAR(240) NOT NULL,
    "industry" VARCHAR(140),
    "websiteUrl" VARCHAR(2048),
    "verifiedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "IndustryPartner_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PartnerSupport" (
    "id" UUID NOT NULL,
    "partnerId" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "supportType" "IndustrySupportType" NOT NULL,
    "description" TEXT,
    "amount" DECIMAL(14,2),
    "currency" CHAR(3),
    "startsAt" TIMESTAMPTZ(6),
    "endsAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "PartnerSupport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollaborationRequest" (
    "id" UUID NOT NULL,
    "partnerId" UUID NOT NULL,
    "challengeId" UUID NOT NULL,
    "requestedById" UUID NOT NULL,
    "supportType" "IndustrySupportType" NOT NULL,
    "details" TEXT NOT NULL,
    "status" "CollaborationStatus" NOT NULL DEFAULT 'REQUESTED',
    "reviewedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "CollaborationRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectProposal" (
    "id" UUID NOT NULL,
    "challengeId" UUID NOT NULL,
    "teamId" UUID NOT NULL,
    "title" VARCHAR(240) NOT NULL,
    "summary" VARCHAR(1000) NOT NULL,
    "description" TEXT NOT NULL,
    "requestedBudget" DECIMAL(14,2),
    "currency" CHAR(3),
    "status" "ProposalStatus" NOT NULL DEFAULT 'DRAFT',
    "submittedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ProjectProposal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProposalDocument" (
    "id" UUID NOT NULL,
    "proposalId" UUID NOT NULL,
    "uploadedById" UUID NOT NULL,
    "fileName" VARCHAR(255) NOT NULL,
    "storageBucket" VARCHAR(120) NOT NULL,
    "storagePath" VARCHAR(1024) NOT NULL,
    "mediaType" VARCHAR(160) NOT NULL,
    "sizeBytes" BIGINT NOT NULL,
    "checksum" VARCHAR(128),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProposalDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProposalReview" (
    "id" UUID NOT NULL,
    "proposalId" UUID NOT NULL,
    "reviewerId" UUID NOT NULL,
    "decision" "ProposalReviewDecision" NOT NULL DEFAULT 'PENDING',
    "comments" TEXT,
    "reviewedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProposalReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Project" (
    "id" UUID NOT NULL,
    "proposalId" UUID NOT NULL,
    "title" VARCHAR(240) NOT NULL,
    "description" TEXT,
    "status" "ProjectStatus" NOT NULL DEFAULT 'PLANNED',
    "startsAt" TIMESTAMPTZ(6),
    "targetDate" TIMESTAMPTZ(6),
    "completedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectMilestone" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "sequence" INTEGER NOT NULL,
    "startsAt" TIMESTAMPTZ(6),
    "dueAt" TIMESTAMPTZ(6),
    "completedAt" TIMESTAMPTZ(6),
    "status" "MilestoneStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ProjectMilestone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectDeliverable" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "milestoneId" UUID,
    "submittedById" UUID NOT NULL,
    "title" VARCHAR(220) NOT NULL,
    "description" TEXT,
    "storageBucket" VARCHAR(120) NOT NULL,
    "storagePath" VARCHAR(1024) NOT NULL,
    "mediaType" VARCHAR(160) NOT NULL,
    "sizeBytes" BIGINT NOT NULL,
    "checksum" VARCHAR(128),
    "status" "DeliverableStatus" NOT NULL DEFAULT 'DRAFT',
    "submittedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ProjectDeliverable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectApproval" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "approverId" UUID NOT NULL,
    "decision" "ProjectApprovalDecision" NOT NULL DEFAULT 'PENDING',
    "comments" TEXT,
    "decidedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectApproval_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectTestResult" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "milestoneId" UUID,
    "testerId" UUID NOT NULL,
    "outcome" "TestOutcome" NOT NULL,
    "summary" TEXT NOT NULL,
    "testedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadata" JSONB,

    CONSTRAINT "ProjectTestResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectImplementation" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "ownerId" UUID,
    "implementingAgency" VARCHAR(240),
    "status" "ImplementationStatus" NOT NULL DEFAULT 'PLANNED',
    "plannedStartAt" TIMESTAMPTZ(6),
    "targetDate" TIMESTAMPTZ(6),
    "implementedAt" TIMESTAMPTZ(6),
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ProjectImplementation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "body" TEXT,
    "data" JSONB,
    "readAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Comment" (
    "id" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "challengeId" UUID,
    "proposalId" UUID,
    "projectId" UUID,
    "body" TEXT NOT NULL,
    "isInternal" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Comment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" UUID NOT NULL,
    "actorId" UUID,
    "action" VARCHAR(120) NOT NULL,
    "entityType" VARCHAR(120) NOT NULL,
    "entityId" UUID,
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_status_createdAt_idx" ON "User"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Role_code_key" ON "Role"("code");

-- CreateIndex
CREATE INDEX "UserRole_roleId_assignedAt_idx" ON "UserRole"("roleId", "assignedAt");

-- CreateIndex
CREATE UNIQUE INDEX "UserProfile_userId_key" ON "UserProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "University_slug_key" ON "University"("slug");

-- CreateIndex
CREATE INDEX "University_country_region_idx" ON "University"("country", "region");

-- CreateIndex
CREATE INDEX "University_isActive_name_idx" ON "University"("isActive", "name");

-- CreateIndex
CREATE INDEX "UniversityDepartment_name_idx" ON "UniversityDepartment"("name");

-- CreateIndex
CREATE UNIQUE INDEX "UniversityDepartment_universityId_name_key" ON "UniversityDepartment"("universityId", "name");

-- CreateIndex
CREATE INDEX "UniversityExpertise_name_idx" ON "UniversityExpertise"("name");

-- CreateIndex
CREATE UNIQUE INDEX "UniversityExpertise_universityId_name_key" ON "UniversityExpertise"("universityId", "name");

-- CreateIndex
CREATE INDEX "UniversityMembership_universityId_role_leftAt_idx" ON "UniversityMembership"("universityId", "role", "leftAt");

-- CreateIndex
CREATE INDEX "UniversityMembership_departmentId_idx" ON "UniversityMembership"("departmentId");

-- CreateIndex
CREATE UNIQUE INDEX "UniversityMembership_userId_universityId_key" ON "UniversityMembership"("userId", "universityId");

-- CreateIndex
CREATE INDEX "UniversityMembershipExpertise_expertiseId_idx" ON "UniversityMembershipExpertise"("expertiseId");

-- CreateIndex
CREATE UNIQUE INDEX "ChallengeCategory_slug_key" ON "ChallengeCategory"("slug");

-- CreateIndex
CREATE INDEX "ChallengeCategory_parentId_isActive_idx" ON "ChallengeCategory"("parentId", "isActive");

-- CreateIndex
CREATE INDEX "Challenge_status_priority_submittedAt_idx" ON "Challenge"("status", "priority", "submittedAt");

-- CreateIndex
CREATE INDEX "Challenge_categoryId_status_idx" ON "Challenge"("categoryId", "status");

-- CreateIndex
CREATE INDEX "Challenge_creatorId_createdAt_idx" ON "Challenge"("creatorId", "createdAt");

-- CreateIndex
CREATE INDEX "Challenge_assignedReviewerId_status_idx" ON "Challenge"("assignedReviewerId", "status");

-- CreateIndex
CREATE INDEX "Challenge_source_submittedAt_idx" ON "Challenge"("source", "submittedAt");

-- CreateIndex
CREATE INDEX "ChallengeAttachment_challengeId_createdAt_idx" ON "ChallengeAttachment"("challengeId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ChallengeAttachment_storageBucket_storagePath_key" ON "ChallengeAttachment"("storageBucket", "storagePath");

-- CreateIndex
CREATE UNIQUE INDEX "ChallengeLocation_challengeId_key" ON "ChallengeLocation"("challengeId");

-- CreateIndex
CREATE INDEX "ChallengeLocation_country_region_city_idx" ON "ChallengeLocation"("country", "region", "city");

-- CreateIndex
CREATE INDEX "ChallengeLocation_latitude_longitude_idx" ON "ChallengeLocation"("latitude", "longitude");

-- CreateIndex
CREATE INDEX "ChallengeTag_tagId_challengeId_idx" ON "ChallengeTag"("tagId", "challengeId");

-- CreateIndex
CREATE UNIQUE INDEX "Tag_slug_key" ON "Tag"("slug");

-- CreateIndex
CREATE INDEX "ChallengeReview_challengeId_createdAt_idx" ON "ChallengeReview"("challengeId", "createdAt");

-- CreateIndex
CREATE INDEX "ChallengeReview_reviewerId_decision_createdAt_idx" ON "ChallengeReview"("reviewerId", "decision", "createdAt");

-- CreateIndex
CREATE INDEX "ReviewComment_reviewId_createdAt_idx" ON "ReviewComment"("reviewId", "createdAt");

-- CreateIndex
CREATE INDEX "ChallengeStatusHistory_challengeId_createdAt_idx" ON "ChallengeStatusHistory"("challengeId", "createdAt");

-- CreateIndex
CREATE INDEX "ChallengeStatusHistory_changedById_createdAt_idx" ON "ChallengeStatusHistory"("changedById", "createdAt");

-- CreateIndex
CREATE INDEX "AIClassification_challengeId_createdAt_idx" ON "AIClassification"("challengeId", "createdAt");

-- CreateIndex
CREATE INDEX "AIClassification_suggestedCategoryId_reviewState_idx" ON "AIClassification"("suggestedCategoryId", "reviewState");

-- CreateIndex
CREATE INDEX "AIClassification_reviewState_createdAt_idx" ON "AIClassification"("reviewState", "createdAt");

-- CreateIndex
CREATE INDEX "AIDuplicateMatch_sourceChallengeId_similarityScore_idx" ON "AIDuplicateMatch"("sourceChallengeId", "similarityScore");

-- CreateIndex
CREATE INDEX "AIDuplicateMatch_candidateChallengeId_idx" ON "AIDuplicateMatch"("candidateChallengeId");

-- CreateIndex
CREATE INDEX "AIDuplicateMatch_reviewState_createdAt_idx" ON "AIDuplicateMatch"("reviewState", "createdAt");

-- CreateIndex
CREATE INDEX "AIDuplicateMatch_reviewedById_reviewedAt_idx" ON "AIDuplicateMatch"("reviewedById", "reviewedAt");

-- CreateIndex
CREATE UNIQUE INDEX "AIDuplicateMatch_sourceChallengeId_candidateChallengeId_mod_key" ON "AIDuplicateMatch"("sourceChallengeId", "candidateChallengeId", "modelName", "modelVersion");

-- CreateIndex
CREATE INDEX "AIUniversityMatch_challengeId_score_idx" ON "AIUniversityMatch"("challengeId", "score");

-- CreateIndex
CREATE INDEX "AIUniversityMatch_universityId_score_idx" ON "AIUniversityMatch"("universityId", "score");

-- CreateIndex
CREATE INDEX "AIUniversityMatch_reviewState_createdAt_idx" ON "AIUniversityMatch"("reviewState", "createdAt");

-- CreateIndex
CREATE INDEX "AIUniversityMatch_reviewedById_reviewedAt_idx" ON "AIUniversityMatch"("reviewedById", "reviewedAt");

-- CreateIndex
CREATE UNIQUE INDEX "AIUniversityMatch_challengeId_universityId_modelName_modelV_key" ON "AIUniversityMatch"("challengeId", "universityId", "modelName", "modelVersion");

-- CreateIndex
CREATE INDEX "ProjectTeam_challengeId_status_idx" ON "ProjectTeam"("challengeId", "status");

-- CreateIndex
CREATE INDEX "ProjectTeam_universityId_status_idx" ON "ProjectTeam"("universityId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectTeam_universityId_name_key" ON "ProjectTeam"("universityId", "name");

-- CreateIndex
CREATE INDEX "TeamMember_userId_leftAt_idx" ON "TeamMember"("userId", "leftAt");

-- CreateIndex
CREATE INDEX "TeamMentor_mentorId_assignedAt_idx" ON "TeamMentor"("mentorId", "assignedAt");

-- CreateIndex
CREATE UNIQUE INDEX "IndustryPartner_userId_key" ON "IndustryPartner"("userId");

-- CreateIndex
CREATE INDEX "IndustryPartner_organizationName_idx" ON "IndustryPartner"("organizationName");

-- CreateIndex
CREATE INDEX "PartnerSupport_partnerId_supportType_createdAt_idx" ON "PartnerSupport"("partnerId", "supportType", "createdAt");

-- CreateIndex
CREATE INDEX "PartnerSupport_projectId_supportType_idx" ON "PartnerSupport"("projectId", "supportType");

-- CreateIndex
CREATE INDEX "CollaborationRequest_partnerId_status_createdAt_idx" ON "CollaborationRequest"("partnerId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "CollaborationRequest_challengeId_status_idx" ON "CollaborationRequest"("challengeId", "status");

-- CreateIndex
CREATE INDEX "CollaborationRequest_requestedById_createdAt_idx" ON "CollaborationRequest"("requestedById", "createdAt");

-- CreateIndex
CREATE INDEX "ProjectProposal_challengeId_status_submittedAt_idx" ON "ProjectProposal"("challengeId", "status", "submittedAt");

-- CreateIndex
CREATE INDEX "ProjectProposal_teamId_status_idx" ON "ProjectProposal"("teamId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectProposal_teamId_challengeId_key" ON "ProjectProposal"("teamId", "challengeId");

-- CreateIndex
CREATE INDEX "ProposalDocument_proposalId_createdAt_idx" ON "ProposalDocument"("proposalId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ProposalDocument_storageBucket_storagePath_key" ON "ProposalDocument"("storageBucket", "storagePath");

-- CreateIndex
CREATE INDEX "ProposalReview_proposalId_createdAt_idx" ON "ProposalReview"("proposalId", "createdAt");

-- CreateIndex
CREATE INDEX "ProposalReview_reviewerId_decision_createdAt_idx" ON "ProposalReview"("reviewerId", "decision", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Project_proposalId_key" ON "Project"("proposalId");

-- CreateIndex
CREATE INDEX "Project_status_targetDate_idx" ON "Project"("status", "targetDate");

-- CreateIndex
CREATE INDEX "ProjectMilestone_projectId_status_dueAt_idx" ON "ProjectMilestone"("projectId", "status", "dueAt");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectMilestone_projectId_sequence_key" ON "ProjectMilestone"("projectId", "sequence");

-- CreateIndex
CREATE INDEX "ProjectDeliverable_projectId_status_createdAt_idx" ON "ProjectDeliverable"("projectId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "ProjectDeliverable_milestoneId_idx" ON "ProjectDeliverable"("milestoneId");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectDeliverable_storageBucket_storagePath_key" ON "ProjectDeliverable"("storageBucket", "storagePath");

-- CreateIndex
CREATE INDEX "ProjectApproval_projectId_createdAt_idx" ON "ProjectApproval"("projectId", "createdAt");

-- CreateIndex
CREATE INDEX "ProjectApproval_approverId_decision_createdAt_idx" ON "ProjectApproval"("approverId", "decision", "createdAt");

-- CreateIndex
CREATE INDEX "ProjectTestResult_projectId_testedAt_idx" ON "ProjectTestResult"("projectId", "testedAt");

-- CreateIndex
CREATE INDEX "ProjectTestResult_milestoneId_outcome_idx" ON "ProjectTestResult"("milestoneId", "outcome");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectImplementation_projectId_key" ON "ProjectImplementation"("projectId");

-- CreateIndex
CREATE INDEX "ProjectImplementation_status_targetDate_idx" ON "ProjectImplementation"("status", "targetDate");

-- CreateIndex
CREATE INDEX "Notification_userId_readAt_createdAt_idx" ON "Notification"("userId", "readAt", "createdAt");

-- CreateIndex
CREATE INDEX "Comment_challengeId_createdAt_idx" ON "Comment"("challengeId", "createdAt");

-- CreateIndex
CREATE INDEX "Comment_proposalId_createdAt_idx" ON "Comment"("proposalId", "createdAt");

-- CreateIndex
CREATE INDEX "Comment_projectId_createdAt_idx" ON "Comment"("projectId", "createdAt");

-- CreateIndex
CREATE INDEX "Comment_authorId_createdAt_idx" ON "Comment"("authorId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_createdAt_idx" ON "AuditLog"("entityType", "entityId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_action_createdAt_idx" ON "AuditLog"("action", "createdAt");

-- AddForeignKey
ALTER TABLE "UserRole" ADD CONSTRAINT "UserRole_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserRole" ADD CONSTRAINT "UserRole_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserProfile" ADD CONSTRAINT "UserProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UniversityDepartment" ADD CONSTRAINT "UniversityDepartment_universityId_fkey" FOREIGN KEY ("universityId") REFERENCES "University"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UniversityExpertise" ADD CONSTRAINT "UniversityExpertise_universityId_fkey" FOREIGN KEY ("universityId") REFERENCES "University"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UniversityMembership" ADD CONSTRAINT "UniversityMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UniversityMembership" ADD CONSTRAINT "UniversityMembership_universityId_fkey" FOREIGN KEY ("universityId") REFERENCES "University"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UniversityMembership" ADD CONSTRAINT "UniversityMembership_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "UniversityDepartment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UniversityMembershipExpertise" ADD CONSTRAINT "UniversityMembershipExpertise_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "UniversityMembership"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UniversityMembershipExpertise" ADD CONSTRAINT "UniversityMembershipExpertise_expertiseId_fkey" FOREIGN KEY ("expertiseId") REFERENCES "UniversityExpertise"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChallengeCategory" ADD CONSTRAINT "ChallengeCategory_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ChallengeCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Challenge" ADD CONSTRAINT "Challenge_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ChallengeCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Challenge" ADD CONSTRAINT "Challenge_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Challenge" ADD CONSTRAINT "Challenge_assignedReviewerId_fkey" FOREIGN KEY ("assignedReviewerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChallengeAttachment" ADD CONSTRAINT "ChallengeAttachment_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "Challenge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChallengeAttachment" ADD CONSTRAINT "ChallengeAttachment_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChallengeLocation" ADD CONSTRAINT "ChallengeLocation_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "Challenge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChallengeTag" ADD CONSTRAINT "ChallengeTag_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "Challenge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChallengeTag" ADD CONSTRAINT "ChallengeTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChallengeReview" ADD CONSTRAINT "ChallengeReview_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "Challenge"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChallengeReview" ADD CONSTRAINT "ChallengeReview_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewComment" ADD CONSTRAINT "ReviewComment_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "ChallengeReview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewComment" ADD CONSTRAINT "ReviewComment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChallengeStatusHistory" ADD CONSTRAINT "ChallengeStatusHistory_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "Challenge"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChallengeStatusHistory" ADD CONSTRAINT "ChallengeStatusHistory_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIClassification" ADD CONSTRAINT "AIClassification_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "Challenge"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIClassification" ADD CONSTRAINT "AIClassification_suggestedCategoryId_fkey" FOREIGN KEY ("suggestedCategoryId") REFERENCES "ChallengeCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIClassification" ADD CONSTRAINT "AIClassification_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIDuplicateMatch" ADD CONSTRAINT "AIDuplicateMatch_sourceChallengeId_fkey" FOREIGN KEY ("sourceChallengeId") REFERENCES "Challenge"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIDuplicateMatch" ADD CONSTRAINT "AIDuplicateMatch_candidateChallengeId_fkey" FOREIGN KEY ("candidateChallengeId") REFERENCES "Challenge"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIDuplicateMatch" ADD CONSTRAINT "AIDuplicateMatch_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIUniversityMatch" ADD CONSTRAINT "AIUniversityMatch_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "Challenge"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIUniversityMatch" ADD CONSTRAINT "AIUniversityMatch_universityId_fkey" FOREIGN KEY ("universityId") REFERENCES "University"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIUniversityMatch" ADD CONSTRAINT "AIUniversityMatch_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectTeam" ADD CONSTRAINT "ProjectTeam_universityId_fkey" FOREIGN KEY ("universityId") REFERENCES "University"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectTeam" ADD CONSTRAINT "ProjectTeam_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "Challenge"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamMember" ADD CONSTRAINT "TeamMember_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "ProjectTeam"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamMember" ADD CONSTRAINT "TeamMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamMentor" ADD CONSTRAINT "TeamMentor_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "ProjectTeam"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamMentor" ADD CONSTRAINT "TeamMentor_mentorId_fkey" FOREIGN KEY ("mentorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IndustryPartner" ADD CONSTRAINT "IndustryPartner_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PartnerSupport" ADD CONSTRAINT "PartnerSupport_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "IndustryPartner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PartnerSupport" ADD CONSTRAINT "PartnerSupport_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollaborationRequest" ADD CONSTRAINT "CollaborationRequest_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "IndustryPartner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollaborationRequest" ADD CONSTRAINT "CollaborationRequest_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "Challenge"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollaborationRequest" ADD CONSTRAINT "CollaborationRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectProposal" ADD CONSTRAINT "ProjectProposal_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "Challenge"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectProposal" ADD CONSTRAINT "ProjectProposal_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "ProjectTeam"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProposalDocument" ADD CONSTRAINT "ProposalDocument_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "ProjectProposal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProposalDocument" ADD CONSTRAINT "ProposalDocument_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProposalReview" ADD CONSTRAINT "ProposalReview_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "ProjectProposal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProposalReview" ADD CONSTRAINT "ProposalReview_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "ProjectProposal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectMilestone" ADD CONSTRAINT "ProjectMilestone_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectDeliverable" ADD CONSTRAINT "ProjectDeliverable_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectDeliverable" ADD CONSTRAINT "ProjectDeliverable_milestoneId_fkey" FOREIGN KEY ("milestoneId") REFERENCES "ProjectMilestone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectDeliverable" ADD CONSTRAINT "ProjectDeliverable_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectApproval" ADD CONSTRAINT "ProjectApproval_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectApproval" ADD CONSTRAINT "ProjectApproval_approverId_fkey" FOREIGN KEY ("approverId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectTestResult" ADD CONSTRAINT "ProjectTestResult_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectTestResult" ADD CONSTRAINT "ProjectTestResult_milestoneId_fkey" FOREIGN KEY ("milestoneId") REFERENCES "ProjectMilestone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectTestResult" ADD CONSTRAINT "ProjectTestResult_testerId_fkey" FOREIGN KEY ("testerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectImplementation" ADD CONSTRAINT "ProjectImplementation_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectImplementation" ADD CONSTRAINT "ProjectImplementation_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "Challenge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "ProjectProposal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Domain checks not represented in the Prisma schema language.
ALTER TABLE "Comment"
  ADD CONSTRAINT "Comment_exactly_one_target_check"
  CHECK (num_nonnulls("challengeId", "proposalId", "projectId") = 1);

ALTER TABLE "AIDuplicateMatch"
  ADD CONSTRAINT "AIDuplicateMatch_distinct_challenges_check"
    CHECK ("sourceChallengeId" <> "candidateChallengeId"),
  ADD CONSTRAINT "AIDuplicateMatch_score_range_check"
    CHECK ("similarityScore" >= 0 AND "similarityScore" <= 1);

ALTER TABLE "AIClassification"
  ADD CONSTRAINT "AIClassification_confidence_range_check"
    CHECK ("confidence" IS NULL OR ("confidence" >= 0 AND "confidence" <= 1));

ALTER TABLE "AIUniversityMatch"
  ADD CONSTRAINT "AIUniversityMatch_score_range_check"
    CHECK ("score" >= 0 AND "score" <= 1);

ALTER TABLE "ChallengeLocation"
  ADD CONSTRAINT "ChallengeLocation_coordinates_pair_check"
    CHECK (("latitude" IS NULL) = ("longitude" IS NULL)),
  ADD CONSTRAINT "ChallengeLocation_latitude_range_check"
    CHECK ("latitude" IS NULL OR "latitude" BETWEEN -90 AND 90),
  ADD CONSTRAINT "ChallengeLocation_longitude_range_check"
    CHECK ("longitude" IS NULL OR "longitude" BETWEEN -180 AND 180);

ALTER TABLE "PartnerSupport"
  ADD CONSTRAINT "PartnerSupport_nonnegative_amount_check"
    CHECK ("amount" IS NULL OR "amount" >= 0);

ALTER TABLE "ProjectProposal"
  ADD CONSTRAINT "ProjectProposal_nonnegative_budget_check"
    CHECK ("requestedBudget" IS NULL OR "requestedBudget" >= 0);

-- Stable role IDs make the required reference data deterministic.
INSERT INTO "Role" ("id", "code", "description") VALUES
  ('00000000-0000-4000-8000-000000000001', 'CITIZEN', 'Community member who submits and collaborates on challenges.'),
  ('00000000-0000-4000-8000-000000000002', 'GOVERNMENT_REVIEWER', 'Government reviewer who assesses and routes challenges.'),
  ('00000000-0000-4000-8000-000000000003', 'UNIVERSITY_ADMIN', 'University administrator who manages institutional participation.'),
  ('00000000-0000-4000-8000-000000000004', 'STUDENT', 'Student who participates in multidisciplinary project teams.'),
  ('00000000-0000-4000-8000-000000000005', 'FACULTY_MENTOR', 'Faculty member who mentors student teams.'),
  ('00000000-0000-4000-8000-000000000006', 'INDUSTRY_PARTNER', 'Industry partner who contributes expertise or resources.'),
  ('00000000-0000-4000-8000-000000000007', 'PLATFORM_ADMIN', 'Platform administrator who manages platform operations.');

COMMIT;