import { Prisma } from "../generated/prisma/client.js";
import {
  AppRoleCode,
  ChallengeStatus,
  CollaborationStatus,
  ImplementationStatus,
  MilestoneStatus,
  ProjectStatus,
  ReviewDecision,
  UniversityMembershipRole,
} from "../generated/prisma/enums.js";
import { getPrisma } from "../config/database.js";
import { type AnalyticsRange, rangeToStartDate } from "../validators/analytics.validator.js";

export class AnalyticsForbiddenError extends Error {
  constructor(message = "You do not have permission to view this analytics scope.") {
    super(message);
  }
}

function createdAtFilter(since?: Date): { gte: Date } | undefined {
  return since ? { gte: since } : undefined;
}

function hasAnyRole(roles: AppRoleCode[], allowed: AppRoleCode[]): boolean {
  return allowed.some((r) => roles.includes(r));
}

async function getAdminUniversityIds(userId: string): Promise<string[]> {
  const rows = await getPrisma().universityMembership.findMany({
    where: { userId, role: UniversityMembershipRole.ADMINISTRATOR, leftAt: null },
    select: { universityId: true },
  });
  return rows.map((r) => r.universityId);
}

export async function getAnalyticsOverview(userId: string, roles: AppRoleCode[], range: AnalyticsRange) {
  const db = getPrisma();
  const since = rangeToStartDate(range);
  const dateFilter = createdAtFilter(since);
  const isStaff = hasAnyRole(roles, [AppRoleCode.PLATFORM_ADMIN, AppRoleCode.GOVERNMENT_REVIEWER]);
  const isCitizenOnly = !isStaff && roles.length === 1 && roles[0] === AppRoleCode.CITIZEN;

  const challengeWhere: Prisma.ChallengeWhereInput = {
    ...(dateFilter ? { createdAt: dateFilter } : {}),
    ...(isCitizenOnly ? { creatorId: userId } : {}),
  };

  const [
    totalChallenges,
    pendingReviews,
    approvedChallenges,
    rejectedChallenges,
    activeUniversities,
    registeredStudents,
    registeredMentors,
    activeProjects,
    completedProjects,
    industryPartners,
  ] = await Promise.all([
    db.challenge.count({ where: challengeWhere }),
    db.challenge.count({
      where: { ...challengeWhere, status: { in: [ChallengeStatus.SUBMITTED, ChallengeStatus.UNDER_REVIEW] } },
    }),
    db.challenge.count({ where: { ...challengeWhere, status: ChallengeStatus.APPROVED } }),
    db.challenge.count({ where: { ...challengeWhere, status: ChallengeStatus.REJECTED } }),
    db.university.count({ where: { isActive: true } }),
    db.userRole.count({ where: { role: { code: AppRoleCode.STUDENT } } }),
    db.userRole.count({ where: { role: { code: AppRoleCode.FACULTY_MENTOR } } }),
    db.project.count({ where: { ...(dateFilter ? { createdAt: dateFilter } : {}), status: ProjectStatus.ACTIVE } }),
    db.project.count({ where: { ...(dateFilter ? { createdAt: dateFilter } : {}), status: ProjectStatus.COMPLETED } }),
    db.industryPartner.count(),
  ]);

  return {
    range,
    scope: isCitizenOnly ? "PERSONAL" : isStaff ? "PLATFORM" : "ROLE_SCOPED",
    kpis: {
      totalChallenges,
      pendingReviews,
      approvedChallenges,
      rejectedChallenges,
      activeUniversities,
      registeredStudents,
      registeredMentors,
      activeProjects,
      completedProjects,
      industryPartners,
    },
  };
}

export async function getChallengeAnalytics(userId: string, roles: AppRoleCode[], range: AnalyticsRange) {
  const db = getPrisma();
  const since = rangeToStartDate(range);
  const dateFilter = createdAtFilter(since);
  const isStaff = hasAnyRole(roles, [AppRoleCode.PLATFORM_ADMIN, AppRoleCode.GOVERNMENT_REVIEWER]);
  const where: Prisma.ChallengeWhereInput = {
    ...(dateFilter ? { createdAt: dateFilter } : {}),
    ...(isStaff ? {} : { OR: [{ creatorId: userId }, { status: { in: [ChallengeStatus.APPROVED, ChallengeStatus.IN_PROGRESS, ChallengeStatus.COMPLETED] } }] }),
  };

  const [byStatusRaw, byPriorityRaw, byCategoryRaw, categories, locationsRaw, timelineRaw] = await Promise.all([
    db.challenge.groupBy({ by: ["status"], where, _count: { _all: true } }),
    db.challenge.groupBy({ by: ["priority"], where, _count: { _all: true } }),
    db.challenge.groupBy({ by: ["categoryId"], where, _count: { _all: true } }),
    db.challengeCategory.findMany({ select: { id: true, name: true } }),
    db.challengeLocation.groupBy({
      by: ["country"],
      where: { challenge: where },
      _count: { _all: true },
      orderBy: { _count: { country: "desc" } },
      take: 8,
    }),
    db.challenge.findMany({
      where,
      select: { createdAt: true },
      orderBy: { createdAt: "asc" },
      take: 500,
    }),
  ]);

  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const timeBuckets = new Map<string, number>();
  for (const row of timelineRaw) {
    const key = row.createdAt.toISOString().slice(0, 10);
    timeBuckets.set(key, (timeBuckets.get(key) ?? 0) + 1);
  }

  return {
    range,
    byStatus: byStatusRaw.map((r) => ({ label: r.status, count: r._count._all })),
    byPriority: byPriorityRaw.map((r) => ({ label: r.priority, count: r._count._all })),
    byCategory: byCategoryRaw.map((r) => ({
      label: categoryMap.get(r.categoryId) ?? "Unknown",
      count: r._count._all,
    })),
    byCountry: locationsRaw.map((r) => ({ label: r.country, count: r._count._all })),
    overTime: Array.from(timeBuckets.entries()).map(([date, count]) => ({ date, count })),
  };
}

export async function getGovernmentAnalytics(roles: AppRoleCode[], range: AnalyticsRange) {
  if (!hasAnyRole(roles, [AppRoleCode.PLATFORM_ADMIN, AppRoleCode.GOVERNMENT_REVIEWER])) {
    throw new AnalyticsForbiddenError();
  }
  const db = getPrisma();
  const since = rangeToStartDate(range);
  const dateFilter = createdAtFilter(since);
  const reviewWhere: Prisma.ChallengeReviewWhereInput = dateFilter ? { createdAt: dateFilter } : {};

  const [pendingWorkload, byDecisionRaw, completedReviews, reviewerCountsRaw] = await Promise.all([
    db.challenge.count({ where: { status: { in: [ChallengeStatus.SUBMITTED, ChallengeStatus.UNDER_REVIEW] } } }),
    db.challengeReview.groupBy({ by: ["decision"], where: reviewWhere, _count: { _all: true } }),
    db.challengeReview.findMany({
      where: { ...reviewWhere, reviewedAt: { not: null } },
      select: { createdAt: true, reviewedAt: true },
      take: 500,
    }),
    db.challengeReview.groupBy({
      by: ["reviewerId"],
      where: reviewWhere,
      _count: { _all: true },
      orderBy: { _count: { reviewerId: "desc" } },
      take: 10,
    }),
  ]);

  let avgReviewHours: number | null = null;
  if (completedReviews.length > 0) {
    const totalHours = completedReviews.reduce((acc, r) => {
      const diffMs = Math.max(0, r.reviewedAt!.getTime() - r.createdAt.getTime());
      return acc + diffMs / 3_600_000;
    }, 0);
    avgReviewHours = Number((totalHours / completedReviews.length).toFixed(2));
  }

  const reviewerIds = reviewerCountsRaw.map((r) => r.reviewerId);
  const reviewers = reviewerIds.length
    ? await db.user.findMany({
        where: { id: { in: reviewerIds } },
        select: { id: true, profile: { select: { displayName: true } } },
      })
    : [];
  const reviewerNames = new Map(reviewers.map((u) => [u.id, u.profile?.displayName ?? "Reviewer"]));

  return {
    range,
    pendingWorkload,
    averageReviewHours: avgReviewHours,
    byDecision: byDecisionRaw.map((r) => ({ label: r.decision, count: r._count._all })),
    reviewerActivity: reviewerCountsRaw.map((r) => ({
      reviewerName: reviewerNames.get(r.reviewerId) ?? "Reviewer",
      count: r._count._all,
    })),
  };
}

export async function getUniversityAnalytics(userId: string, roles: AppRoleCode[]) {
  if (
    !hasAnyRole(roles, [
      AppRoleCode.PLATFORM_ADMIN,
      AppRoleCode.GOVERNMENT_REVIEWER,
      AppRoleCode.UNIVERSITY_ADMIN,
    ])
  ) {
    throw new AnalyticsForbiddenError();
  }

  const db = getPrisma();
  const isUniAdminOnly =
    roles.includes(AppRoleCode.UNIVERSITY_ADMIN) &&
    !hasAnyRole(roles, [AppRoleCode.PLATFORM_ADMIN, AppRoleCode.GOVERNMENT_REVIEWER]);
  const scopedIds = isUniAdminOnly ? await getAdminUniversityIds(userId) : undefined;

  const uniWhere: Prisma.UniversityWhereInput = scopedIds ? { id: { in: scopedIds } } : {};

  const [totalUniversities, activeUniversities, universities, expertiseRaw] = await Promise.all([
    db.university.count({ where: uniWhere }),
    db.university.count({ where: { ...uniWhere, isActive: true } }),
    db.university.findMany({
      where: uniWhere,
      take: 15,
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        acronym: true,
        _count: { select: { memberships: { where: { leftAt: null } }, teams: true, departments: true } },
      },
    }),
    db.universityExpertise.groupBy({
      by: ["name"],
      ...(scopedIds ? { where: { universityId: { in: scopedIds } } } : {}),
      _count: { _all: true },
      orderBy: { _count: { name: "desc" } },
      take: 10,
    }),
  ]);

  return {
    totalUniversities,
    activeUniversities,
    participation: universities.map((u) => ({
      id: u.id,
      name: u.acronym ? `${u.acronym} — ${u.name}` : u.name,
      memberships: u._count.memberships,
      teams: u._count.teams,
      departments: u._count.departments,
    })),
    topExpertise: expertiseRaw.map((e) => ({ label: e.name, count: e._count._all })),
  };
}

export async function getProjectAnalytics(userId: string, roles: AppRoleCode[], range: AnalyticsRange) {
  const db = getPrisma();
  const since = rangeToStartDate(range);
  const dateFilter = createdAtFilter(since);

  let projectWhere: Prisma.ProjectWhereInput = dateFilter ? { createdAt: dateFilter } : {};
  if (!hasAnyRole(roles, [AppRoleCode.PLATFORM_ADMIN, AppRoleCode.GOVERNMENT_REVIEWER])) {
    if (roles.includes(AppRoleCode.UNIVERSITY_ADMIN)) {
      const uniIds = await getAdminUniversityIds(userId);
      projectWhere = { ...projectWhere, proposal: { team: { universityId: { in: uniIds } } } };
    } else if (roles.includes(AppRoleCode.FACULTY_MENTOR)) {
      projectWhere = { ...projectWhere, proposal: { team: { mentors: { some: { mentorId: userId } } } } };
    } else if (roles.includes(AppRoleCode.STUDENT)) {
      projectWhere = { ...projectWhere, proposal: { team: { members: { some: { userId, leftAt: null } } } } };
    } else if (roles.includes(AppRoleCode.INDUSTRY_PARTNER)) {
      projectWhere = { ...projectWhere, supports: { some: { partner: { userId } } } };
    } else {
      projectWhere = { ...projectWhere, status: ProjectStatus.COMPLETED };
    }
  }

  const [byStatusRaw, milestonesRaw, overdueMilestones, deliverablesRaw, implementationsRaw] = await Promise.all([
    db.project.groupBy({ by: ["status"], where: projectWhere, _count: { _all: true } }),
    db.projectMilestone.groupBy({ by: ["status"], where: { project: projectWhere }, _count: { _all: true } }),
    db.projectMilestone.count({
      where: {
        project: projectWhere,
        status: { notIn: [MilestoneStatus.COMPLETED, MilestoneStatus.CANCELLED] },
        dueAt: { lt: new Date() },
      },
    }),
    db.projectDeliverable.groupBy({ by: ["status"], where: { project: projectWhere }, _count: { _all: true } }),
    db.projectImplementation.groupBy({ by: ["status"], where: { project: projectWhere }, _count: { _all: true } }),
  ]);

  const totalMilestones = milestonesRaw.reduce((acc, r) => acc + r._count._all, 0);
  const completedMilestones = milestonesRaw.find((r) => r.status === MilestoneStatus.COMPLETED)?._count._all ?? 0;

  return {
    range,
    byStatus: byStatusRaw.map((r) => ({ label: r.status, count: r._count._all })),
    milestones: {
      total: totalMilestones,
      completed: completedMilestones,
      overdue: overdueMilestones,
      completionPercent: totalMilestones ? Math.round((completedMilestones / totalMilestones) * 100) : 0,
      byStatus: milestonesRaw.map((r) => ({ label: r.status, count: r._count._all })),
    },
    deliverablesByStatus: deliverablesRaw.map((r) => ({ label: r.status, count: r._count._all })),
    implementationsByStatus: implementationsRaw.map((r) => ({ label: r.status, count: r._count._all })),
  };
}

export async function getIndustryAnalytics(userId: string, roles: AppRoleCode[], range: AnalyticsRange) {
  if (
    !hasAnyRole(roles, [
      AppRoleCode.PLATFORM_ADMIN,
      AppRoleCode.GOVERNMENT_REVIEWER,
      AppRoleCode.UNIVERSITY_ADMIN,
      AppRoleCode.INDUSTRY_PARTNER,
    ])
  ) {
    throw new AnalyticsForbiddenError();
  }

  const db = getPrisma();
  const since = rangeToStartDate(range);
  const dateFilter = createdAtFilter(since);
  const isPartnerOnly =
    roles.includes(AppRoleCode.INDUSTRY_PARTNER) &&
    !hasAnyRole(roles, [AppRoleCode.PLATFORM_ADMIN, AppRoleCode.GOVERNMENT_REVIEWER, AppRoleCode.UNIVERSITY_ADMIN]);

  const partnerFilter = isPartnerOnly ? { partner: { userId } } : {};

  const [
    totalPartners,
    verifiedPartners,
    partnersByIndustryRaw,
    collabByStatusRaw,
    collabByTypeRaw,
    supportsByTypeRaw,
    fundingByCurrencyRaw,
  ] = await Promise.all([
    db.industryPartner.count(),
    db.industryPartner.count({ where: { verifiedAt: { not: null } } }),
    db.industryPartner.groupBy({
      by: ["industry"],
      _count: { _all: true },
      orderBy: { _count: { industry: "desc" } },
      take: 10,
    }),
    db.collaborationRequest.groupBy({
      by: ["status"],
      where: { ...partnerFilter, ...(dateFilter ? { createdAt: dateFilter } : {}) },
      _count: { _all: true },
    }),
    db.collaborationRequest.groupBy({
      by: ["supportType"],
      where: { ...partnerFilter, ...(dateFilter ? { createdAt: dateFilter } : {}) },
      _count: { _all: true },
    }),
    db.partnerSupport.groupBy({
      by: ["supportType"],
      where: { ...partnerFilter, ...(dateFilter ? { createdAt: dateFilter } : {}) },
      _count: { _all: true },
    }),
    db.partnerSupport.groupBy({
      by: ["currency"],
      where: { ...partnerFilter, amount: { not: null }, ...(dateFilter ? { createdAt: dateFilter } : {}) },
      _sum: { amount: true },
    }),
  ]);

  return {
    range,
    totalPartners,
    verifiedPartners,
    partnersByIndustry: partnersByIndustryRaw.map((r) => ({ label: r.industry ?? "Unspecified", count: r._count._all })),
    collaborationsByStatus: collabByStatusRaw.map((r) => ({ label: r.status, count: r._count._all })),
    collaborationsByType: collabByTypeRaw.map((r) => ({ label: r.supportType, count: r._count._all })),
    supportsByType: supportsByTypeRaw.map((r) => ({ label: r.supportType, count: r._count._all })),
    fundingByCurrency: fundingByCurrencyRaw.map((r) => ({
      currency: r.currency ?? "N/A",
      totalAmount: r._sum.amount?.toString() ?? "0",
    })),
  };
}

export async function getImpactAnalytics(range: AnalyticsRange) {
  const db = getPrisma();
  const since = rangeToStartDate(range);
  const dateFilter = createdAtFilter(since);

  const [implementedSolutions, completedProjects, approvedChallenges, acceptedCollaborations] = await Promise.all([
    db.projectImplementation.count({
      where: { status: ImplementationStatus.IMPLEMENTED, ...(dateFilter ? { createdAt: dateFilter } : {}) },
    }),
    db.project.count({
      where: { status: ProjectStatus.COMPLETED, ...(dateFilter ? { createdAt: dateFilter } : {}) },
    }),
    db.challenge.count({
      where: { status: { in: [ChallengeStatus.APPROVED, ChallengeStatus.IN_PROGRESS, ChallengeStatus.COMPLETED] }, ...(dateFilter ? { createdAt: dateFilter } : {}) },
    }),
    db.collaborationRequest.count({
      where: { status: CollaborationStatus.ACCEPTED, ...(dateFilter ? { createdAt: dateFilter } : {}) },
    }),
  ]);

  return {
    range,
    implementedSolutions,
    completedProjects,
    approvedChallenges,
    acceptedCollaborations,
    limitationNote: "Direct beneficiary headcount metrics are not tracked in the current database schema.",
  };
}
