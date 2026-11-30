import { randomUUID } from "node:crypto";
import { Prisma } from "../generated/prisma/client.js";
import {
  AppRoleCode,
  ChallengeStatus,
  DeliverableStatus,
  ImplementationStatus,
  MilestoneStatus,
  NotificationType,
  ProjectApprovalDecision,
  ProjectStatus,
  ProposalReviewDecision,
  ProposalStatus,
  TeamMemberRole,
  TestOutcome,
} from "../generated/prisma/enums.js";
import { getPrisma } from "../config/database.js";
import { notifyUsers } from "./notification.service.js";
import { canManageUniversity } from "./university.service.js";

export class ProjectNotFoundError extends Error {
  constructor(message = "Project or record not found.") {
    super(message);
  }
}

export class ProjectBadRequestError extends Error {
  constructor(message: string) {
    super(message);
  }
}

export class ProjectConflictError extends Error {
  constructor(message: string) {
    super(message);
  }
}

export class ProjectForbiddenError extends Error {
  constructor(message = "You do not have permission to perform this project action.") {
    super(message);
  }
}

async function getProjectAccessContext(projectId: string, userId: string, roles: AppRoleCode[]) {
  const db = getPrisma();
  const project = await db.project.findUnique({
    where: { id: projectId },
    include: {
      proposal: {
        include: {
          team: {
            include: {
              members: { where: { leftAt: null }, select: { userId: true, role: true } },
              mentors: { select: { mentorId: true } },
            },
          },
        },
      },
    },
  });
  if (!project) throw new ProjectNotFoundError("Project not found.");

  const isPlatformAdmin = roles.includes(AppRoleCode.PLATFORM_ADMIN);
  const isUniAdmin = await canManageUniversity(project.proposal.team.universityId, userId, roles);
  const member = project.proposal.team.members.find((m) => m.userId === userId);
  const isTeamLead = member?.role === TeamMemberRole.LEAD;
  const isTeamMember = Boolean(member);
  const isMentor = project.proposal.team.mentors.some((m) => m.mentorId === userId);

  return {
    project,
    isPlatformAdmin,
    isUniAdmin,
    isTeamLead,
    isTeamMember,
    isMentor,
    canEditProject: isPlatformAdmin || isUniAdmin || isTeamLead,
    canContribute: isPlatformAdmin || isUniAdmin || isTeamMember || isMentor,
    canReviewOrApprove: isPlatformAdmin || isUniAdmin || isMentor,
  };
}

export async function createProposal(
  actorId: string,
  roles: AppRoleCode[],
  input: {
    challengeId: string;
    teamId: string;
    title: string;
    summary: string;
    description: string;
    requestedBudget?: number | undefined;
    currency?: string | undefined;
  },
) {
  const db = getPrisma();
  const [challenge, team] = await Promise.all([
    db.challenge.findUnique({ where: { id: input.challengeId }, select: { id: true, status: true } }),
    db.projectTeam.findUnique({
      where: { id: input.teamId },
      include: { members: { where: { leftAt: null }, select: { userId: true } } },
    }),
  ]);
  if (!challenge || (challenge.status !== ChallengeStatus.APPROVED && challenge.status !== ChallengeStatus.IN_PROGRESS)) {
    throw new ProjectBadRequestError("Proposals can only target APPROVED or IN_PROGRESS challenges.");
  }
  if (!team) throw new ProjectBadRequestError("Project team not found.");

  const isAdmin = await canManageUniversity(team.universityId, actorId, roles);
  if (!isAdmin && !team.members.some((m) => m.userId === actorId)) {
    throw new ProjectForbiddenError("Only team members or university administrators may submit a proposal.");
  }

  try {
    const created = await db.projectProposal.create({
      data: {
        challengeId: challenge.id,
        teamId: team.id,
        title: input.title,
        summary: input.summary,
        description: input.description,
        status: ProposalStatus.SUBMITTED,
        submittedAt: new Date(),
        ...(input.requestedBudget !== undefined ? { requestedBudget: new Prisma.Decimal(input.requestedBudget.toFixed(2)) } : {}),
        ...(input.currency !== undefined ? { currency: input.currency } : {}),
      },
      include: {
        challenge: { select: { id: true, title: true } },
        team: { select: { id: true, name: true, university: { select: { id: true, name: true } } } },
      },
    });
    return { ...created, requestedBudget: created.requestedBudget?.toString() ?? null };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      throw new ProjectConflictError("This team already has a proposal for this challenge.");
    }
    throw error;
  }
}

export async function listProposals() {
  const rows = await getPrisma().projectProposal.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      challenge: { select: { id: true, title: true, status: true } },
      team: { select: { id: true, name: true, university: { select: { id: true, name: true } } } },
      project: { select: { id: true, status: true } },
    },
  });
  return rows.map((r) => ({ ...r, requestedBudget: r.requestedBudget?.toString() ?? null }));
}

export async function approveProposal(proposalId: string, reviewerId: string, roles: AppRoleCode[]) {
  const db = getPrisma();
  const proposal = await db.projectProposal.findUnique({
    where: { id: proposalId },
    include: { team: { select: { universityId: true } } },
  });
  if (!proposal) throw new ProjectNotFoundError("Proposal not found.");

  const allowed =
    roles.includes(AppRoleCode.PLATFORM_ADMIN) ||
    roles.includes(AppRoleCode.GOVERNMENT_REVIEWER) ||
    (await canManageUniversity(proposal.team.universityId, reviewerId, roles));
  if (!allowed) throw new ProjectForbiddenError("You do not have permission to approve proposals.");
  if (proposal.status === ProposalStatus.APPROVED) throw new ProjectConflictError("Proposal is already approved.");

  return db.$transaction(async (tx) => {
    const updated = await tx.projectProposal.update({
      where: { id: proposalId },
      data: { status: ProposalStatus.APPROVED },
    });
    await tx.proposalReview.create({
      data: {
        proposalId,
        reviewerId,
        decision: ProposalReviewDecision.APPROVED,
        reviewedAt: new Date(),
      },
    });
    return { ...updated, requestedBudget: updated.requestedBudget?.toString() ?? null };
  });
}

export async function createProject(
  actorId: string,
  roles: AppRoleCode[],
  input: {
    proposalId: string;
    title?: string | undefined;
    description?: string | undefined;
    startsAt?: string | undefined;
    targetDate?: string | undefined;
  },
) {
  const db = getPrisma();
  const proposal = await db.projectProposal.findUnique({
    where: { id: input.proposalId },
    include: {
      challenge: { select: { id: true, status: true } },
      team: {
        include: { members: { where: { leftAt: null }, select: { userId: true, role: true } } },
      },
      project: { select: { id: true } },
    },
  });
  if (!proposal) throw new ProjectNotFoundError("Proposal not found.");
  if (proposal.status !== ProposalStatus.APPROVED) {
    throw new ProjectConflictError("A project can only be created from an APPROVED proposal.");
  }
  if (proposal.project) {
    throw new ProjectConflictError("A project has already been created for this proposal.");
  }

  const isAdmin = await canManageUniversity(proposal.team.universityId, actorId, roles);
  const isLead = proposal.team.members.some((m) => m.userId === actorId && m.role === TeamMemberRole.LEAD);
  if (!isAdmin && !isLead) {
    throw new ProjectForbiddenError("Only team leads or administrators may initialize a project.");
  }

  return db.$transaction(async (tx) => {
    const project = await tx.project.create({
      data: {
        proposalId: proposal.id,
        title: input.title ?? proposal.title,
        description: input.description ?? proposal.description,
        status: ProjectStatus.PLANNED,
        ...(input.startsAt ? { startsAt: new Date(input.startsAt) } : {}),
        ...(input.targetDate ? { targetDate: new Date(input.targetDate) } : {}),
      },
      include: {
        proposal: {
          include: {
            challenge: { select: { id: true, title: true } },
            team: { select: { id: true, name: true, university: { select: { id: true, name: true } } } },
          },
        },
      },
    });

    if (proposal.challenge.status === ChallengeStatus.APPROVED) {
      await tx.challenge.update({
        where: { id: proposal.challenge.id },
        data: { status: ChallengeStatus.IN_PROGRESS },
      });
    }

    return project;
  });
}

export async function listProjects(query: {
  page: number;
  pageSize: number;
  search?: string | undefined;
  challengeId?: string | undefined;
  universityId?: string | undefined;
  teamId?: string | undefined;
  status?: ProjectStatus | undefined;
  sort: "newest" | "oldest";
}) {
  const db = getPrisma();
  const where: Prisma.ProjectWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: "insensitive" } },
            { description: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(query.challengeId || query.universityId || query.teamId
      ? {
          proposal: {
            ...(query.challengeId ? { challengeId: query.challengeId } : {}),
            ...(query.teamId ? { teamId: query.teamId } : {}),
            ...(query.universityId ? { team: { universityId: query.universityId } } : {}),
          },
        }
      : {}),
  };

  const [total, data, statusCounts, pendingApprovals] = await Promise.all([
    db.project.count({ where }),
    db.project.findMany({
      where,
      orderBy: { createdAt: query.sort === "newest" ? "desc" : "asc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: {
        proposal: {
          select: {
            challenge: { select: { id: true, title: true, status: true } },
            team: {
              select: {
                id: true,
                name: true,
                university: { select: { id: true, name: true, acronym: true } },
              },
            },
          },
        },
        _count: { select: { milestones: true, deliverables: true, approvals: true, testResults: true } },
      },
    }),
    db.project.groupBy({ by: ["status"], _count: { _all: true } }),
    db.projectApproval.count({ where: { decision: ProjectApprovalDecision.PENDING } }),
  ]);

  const counts = new Map<ProjectStatus, number>(statusCounts.map((r) => [r.status, r._count._all]));
  return {
    data,
    pagination: { page: query.page, pageSize: query.pageSize, total, pages: Math.ceil(total / query.pageSize) },
    summary: {
      totalProjects: Array.from(counts.values()).reduce((a, b) => a + b, 0),
      activeProjects: counts.get(ProjectStatus.ACTIVE) ?? 0,
      completedProjects: counts.get(ProjectStatus.COMPLETED) ?? 0,
      pendingApprovals,
    },
  };
}

export async function getProjectDetail(projectId: string) {
  const project = await getPrisma().project.findUnique({
    where: { id: projectId },
    include: {
      proposal: {
        include: {
          challenge: { select: { id: true, title: true, status: true, priority: true } },
          team: {
            include: {
              university: { select: { id: true, name: true, acronym: true, country: true } },
              members: {
                where: { leftAt: null },
                include: { user: { select: { id: true, profile: { select: { displayName: true } } } } },
              },
              mentors: {
                include: { mentor: { select: { id: true, profile: { select: { displayName: true } } } } },
              },
            },
          },
        },
      },
      milestones: { orderBy: { sequence: "asc" } },
      deliverables: {
        orderBy: { createdAt: "desc" },
        include: {
          milestone: { select: { id: true, title: true } },
          submittedBy: { select: { id: true, profile: { select: { displayName: true } } } },
        },
      },
      approvals: {
        orderBy: { createdAt: "desc" },
        include: { approver: { select: { id: true, profile: { select: { displayName: true } } } } },
      },
      testResults: {
        orderBy: { testedAt: "desc" },
        include: {
          milestone: { select: { id: true, title: true } },
          tester: { select: { id: true, profile: { select: { displayName: true } } } },
        },
      },
      implementation: true,
    },
  });
  if (!project) throw new ProjectNotFoundError("Project not found.");

  const progress = computeProgressSummary(project);
  return {
    ...project,
    proposal: { ...project.proposal, requestedBudget: project.proposal.requestedBudget?.toString() ?? null },
    deliverables: project.deliverables.map((d) => ({ ...d, sizeBytes: d.sizeBytes.toString() })),
    progress,
  };
}

function computeProgressSummary(project: {
  status: ProjectStatus;
  milestones: { status: MilestoneStatus; dueAt: Date | null }[];
  deliverables: { status: DeliverableStatus }[];
  approvals: { decision: ProjectApprovalDecision }[];
  testResults: { outcome: TestOutcome }[];
}) {
  const now = Date.now();
  const totalMilestones = project.milestones.length;
  const completedMilestones = project.milestones.filter((m) => m.status === MilestoneStatus.COMPLETED).length;
  const overdueMilestones = project.milestones.filter(
    (m) => m.status !== MilestoneStatus.COMPLETED && m.status !== MilestoneStatus.CANCELLED && m.dueAt && m.dueAt.getTime() < now,
  ).length;
  const milestoneCompletionPercent = totalMilestones ? Math.round((completedMilestones / totalMilestones) * 100) : 0;

  return {
    projectStatus: project.status,
    totalMilestones,
    completedMilestones,
    overdueMilestones,
    milestoneCompletionPercent,
    totalDeliverables: project.deliverables.length,
    acceptedDeliverables: project.deliverables.filter((d) => d.status === DeliverableStatus.ACCEPTED).length,
    pendingApprovals: project.approvals.filter((a) => a.decision === ProjectApprovalDecision.PENDING).length,
    approvedApprovals: project.approvals.filter((a) => a.decision === ProjectApprovalDecision.APPROVED).length,
    testsPassed: project.testResults.filter((t) => t.outcome === TestOutcome.PASSED).length,
    testsFailed: project.testResults.filter((t) => t.outcome === TestOutcome.FAILED).length,
    testsTotal: project.testResults.length,
  };
}

export async function getProjectProgress(projectId: string) {
  const detail = await getProjectDetail(projectId);
  return detail.progress;
}

export async function updateProject(
  projectId: string,
  userId: string,
  roles: AppRoleCode[],
  input: {
    title?: string | undefined;
    description?: string | null | undefined;
    status?: ProjectStatus | undefined;
    startsAt?: string | null | undefined;
    targetDate?: string | null | undefined;
  },
) {
  const ctx = await getProjectAccessContext(projectId, userId, roles);
  if (!ctx.canEditProject) throw new ProjectForbiddenError("Only project leads or administrators may update the project.");

  return getPrisma().project.update({
    where: { id: projectId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.status !== undefined
        ? {
            status: input.status,
            ...(input.status === ProjectStatus.COMPLETED ? { completedAt: new Date() } : {}),
          }
        : {}),
      ...(input.startsAt !== undefined ? { startsAt: input.startsAt ? new Date(input.startsAt) : null } : {}),
      ...(input.targetDate !== undefined ? { targetDate: input.targetDate ? new Date(input.targetDate) : null } : {}),
    },
  });
}

export async function createMilestone(
  projectId: string,
  userId: string,
  roles: AppRoleCode[],
  input: { title: string; description?: string | undefined; startsAt?: string | undefined; dueAt?: string | undefined },
) {
  const ctx = await getProjectAccessContext(projectId, userId, roles);
  if (!ctx.canContribute) throw new ProjectForbiddenError();
  if (input.startsAt && input.dueAt && new Date(input.startsAt) > new Date(input.dueAt)) {
    throw new ProjectBadRequestError("Milestone start date cannot be after due date.");
  }

  const maxSeq = await getPrisma().projectMilestone.aggregate({
    where: { projectId },
    _max: { sequence: true },
  });
  const nextSeq = (maxSeq._max.sequence ?? 0) + 1;

  return getPrisma().projectMilestone.create({
    data: {
      projectId,
      title: input.title,
      sequence: nextSeq,
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.startsAt ? { startsAt: new Date(input.startsAt) } : {}),
      ...(input.dueAt ? { dueAt: new Date(input.dueAt) } : {}),
    },
  });
}

export async function listMilestones(projectId: string) {
  const proj = await getPrisma().project.findUnique({ where: { id: projectId }, select: { id: true } });
  if (!proj) throw new ProjectNotFoundError("Project not found.");
  return getPrisma().projectMilestone.findMany({ where: { projectId }, orderBy: { sequence: "asc" } });
}

export async function updateMilestone(
  projectId: string,
  milestoneId: string,
  userId: string,
  roles: AppRoleCode[],
  input: {
    title?: string | undefined;
    description?: string | null | undefined;
    startsAt?: string | null | undefined;
    dueAt?: string | null | undefined;
    status?: MilestoneStatus | undefined;
  },
) {
  const ctx = await getProjectAccessContext(projectId, userId, roles);
  if (!ctx.canContribute) throw new ProjectForbiddenError();

  const existing = await getPrisma().projectMilestone.findFirst({ where: { id: milestoneId, projectId } });
  if (!existing) throw new ProjectNotFoundError("Milestone not found.");

  const updated = await getPrisma().projectMilestone.update({
    where: { id: milestoneId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.startsAt !== undefined ? { startsAt: input.startsAt ? new Date(input.startsAt) : null } : {}),
      ...(input.dueAt !== undefined ? { dueAt: input.dueAt ? new Date(input.dueAt) : null } : {}),
      ...(input.status !== undefined
        ? {
            status: input.status,
            ...(input.status === MilestoneStatus.COMPLETED ? { completedAt: new Date() } : { completedAt: null }),
          }
        : {}),
    },
  });

  if (input.status !== undefined) {
    await notifyUsers({
      userIds: ctx.project.proposal.team.members.map((m) => m.userId),
      type: NotificationType.PROJECT_UPDATE,
      title: `Milestone updated: ${updated.title}`,
      body: `Milestone status changed to ${updated.status}.`,
      data: { projectId, milestoneId: updated.id },
    });
  }

  return updated;
}

export async function deleteMilestone(projectId: string, milestoneId: string, userId: string, roles: AppRoleCode[]) {
  const ctx = await getProjectAccessContext(projectId, userId, roles);
  if (!ctx.canEditProject) throw new ProjectForbiddenError();

  const existing = await getPrisma().projectMilestone.findFirst({ where: { id: milestoneId, projectId } });
  if (!existing) throw new ProjectNotFoundError("Milestone not found.");
  if (existing.status === MilestoneStatus.COMPLETED) {
    throw new ProjectConflictError("Completed milestones cannot be deleted.");
  }
  await getPrisma().projectMilestone.delete({ where: { id: milestoneId } });
}

export async function createDeliverable(
  projectId: string,
  userId: string,
  roles: AppRoleCode[],
  input: {
    title: string;
    description?: string | undefined;
    milestoneId?: string | undefined;
    fileName: string;
    mediaType: string;
    sizeBytes: number;
    storagePath?: string | undefined;
  },
) {
  const ctx = await getProjectAccessContext(projectId, userId, roles);
  if (!ctx.canContribute) throw new ProjectForbiddenError();

  if (input.milestoneId) {
    const ms = await getPrisma().projectMilestone.findFirst({
      where: { id: input.milestoneId, projectId },
      select: { id: true },
    });
    if (!ms) throw new ProjectBadRequestError("Milestone must belong to this project.");
  }

  const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 120);
  const created = await getPrisma().projectDeliverable.create({
    data: {
      projectId,
      submittedById: userId,
      title: input.title,
      storageBucket: "private-deliverables",
      storagePath: input.storagePath ?? `projects/${projectId}/${randomUUID()}-${safeName}`,
      mediaType: input.mediaType,
      sizeBytes: BigInt(input.sizeBytes),
      status: DeliverableStatus.SUBMITTED,
      submittedAt: new Date(),
      ...(input.milestoneId ? { milestoneId: input.milestoneId } : {}),
      ...(input.description ? { description: input.description } : {}),
    },
  });
  return { ...created, sizeBytes: created.sizeBytes.toString() };
}

export async function listDeliverables(projectId: string) {
  const proj = await getPrisma().project.findUnique({ where: { id: projectId }, select: { id: true } });
  if (!proj) throw new ProjectNotFoundError("Project not found.");
  const rows = await getPrisma().projectDeliverable.findMany({
    where: { projectId },
    orderBy: { createdAt: "desc" },
    include: {
      milestone: { select: { id: true, title: true } },
      submittedBy: { select: { id: true, profile: { select: { displayName: true } } } },
    },
  });
  return rows.map((d) => ({ ...d, sizeBytes: d.sizeBytes.toString() }));
}

export async function updateDeliverable(
  projectId: string,
  deliverableId: string,
  userId: string,
  roles: AppRoleCode[],
  input: { title?: string | undefined; description?: string | null | undefined; status?: DeliverableStatus | undefined },
) {
  const ctx = await getProjectAccessContext(projectId, userId, roles);
  if (!ctx.canContribute) throw new ProjectForbiddenError();

  if (
    input.status &&
    (input.status === DeliverableStatus.ACCEPTED ||
      input.status === DeliverableStatus.REJECTED ||
      input.status === DeliverableStatus.NEEDS_REVISION) &&
    !ctx.canReviewOrApprove
  ) {
    throw new ProjectForbiddenError("Only mentors or administrators may review deliverables.");
  }

  const existing = await getPrisma().projectDeliverable.findFirst({ where: { id: deliverableId, projectId } });
  if (!existing) throw new ProjectNotFoundError("Deliverable not found.");

  const updated = await getPrisma().projectDeliverable.update({
    where: { id: deliverableId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    },
  });
  if (input.status !== undefined) {
    await notifyUsers({
      userIds: ctx.project.proposal.team.members.map((m) => m.userId),
      type: NotificationType.PROJECT_UPDATE,
      title: `Deliverable reviewed: ${updated.title}`,
      body: `Deliverable status is now ${updated.status}.`,
      data: { projectId, deliverableId: updated.id },
    });
  }
  return { ...updated, sizeBytes: updated.sizeBytes.toString() };
}

export async function submitProjectApproval(
  projectId: string,
  approverId: string,
  roles: AppRoleCode[],
  input: { decision: ProjectApprovalDecision; comments?: string | undefined },
) {
  const ctx = await getProjectAccessContext(projectId, approverId, roles);
  if (!ctx.canReviewOrApprove) {
    throw new ProjectForbiddenError("Only assigned mentors, university administrators, or platform administrators may approve projects.");
  }
  if ((input.decision === ProjectApprovalDecision.REJECTED || input.decision === ProjectApprovalDecision.NEEDS_REVISION) && !input.comments) {
    throw new ProjectBadRequestError("Comments are required when rejecting or requesting revisions.");
  }

  return getPrisma().$transaction(async (tx) => {
    const approval = await tx.projectApproval.create({
      data: {
        projectId,
        approverId,
        decision: input.decision,
        ...(input.comments ? { comments: input.comments } : {}),
        ...(input.decision !== ProjectApprovalDecision.PENDING ? { decidedAt: new Date() } : {}),
      },
      include: { approver: { select: { id: true, profile: { select: { displayName: true } } } } },
    });

    if (input.decision === ProjectApprovalDecision.APPROVED && ctx.project.status === ProjectStatus.PLANNED) {
      await tx.project.update({ where: { id: projectId }, data: { status: ProjectStatus.ACTIVE, startsAt: ctx.project.startsAt ?? new Date() } });
    }

    const memberIds = ctx.project.proposal.team.members.map((m) => m.userId);
    if (memberIds.length) {
      await tx.notification.createMany({
        data: memberIds.map((uid) => ({
          userId: uid,
          type: NotificationType.PROJECT_UPDATE,
          title: `Project approval decision: ${input.decision}`,
          ...(input.comments ? { body: input.comments } : {}),
          data: { projectId, decision: input.decision },
        })),
      });
    }

    return approval;
  });
}

export async function listProjectApprovals(projectId: string) {
  const proj = await getPrisma().project.findUnique({ where: { id: projectId }, select: { id: true } });
  if (!proj) throw new ProjectNotFoundError("Project not found.");
  return getPrisma().projectApproval.findMany({
    where: { projectId },
    orderBy: { createdAt: "desc" },
    include: { approver: { select: { id: true, profile: { select: { displayName: true } } } } },
  });
}

export async function createTestResult(
  projectId: string,
  testerId: string,
  roles: AppRoleCode[],
  input: {
    milestoneId?: string | undefined;
    title: string;
    methodology?: string | undefined;
    environment?: string | undefined;
    expectedResult?: string | undefined;
    actualResult?: string | undefined;
    outcome: TestOutcome;
    summary: string;
  },
) {
  const ctx = await getProjectAccessContext(projectId, testerId, roles);
  if (!ctx.canContribute) throw new ProjectForbiddenError();

  if (input.milestoneId) {
    const ms = await getPrisma().projectMilestone.findFirst({ where: { id: input.milestoneId, projectId }, select: { id: true } });
    if (!ms) throw new ProjectBadRequestError("Milestone must belong to this project.");
  }

  return getPrisma().projectTestResult.create({
    data: {
      projectId,
      testerId,
      outcome: input.outcome,
      summary: input.summary,
      ...(input.milestoneId ? { milestoneId: input.milestoneId } : {}),
      metadata: {
        title: input.title,
        methodology: input.methodology ?? null,
        environment: input.environment ?? null,
        expectedResult: input.expectedResult ?? null,
        actualResult: input.actualResult ?? null,
      } as Prisma.InputJsonValue,
    },
    include: {
      milestone: { select: { id: true, title: true } },
      tester: { select: { id: true, profile: { select: { displayName: true } } } },
    },
  });
}

export async function listTestResults(projectId: string) {
  const proj = await getPrisma().project.findUnique({ where: { id: projectId }, select: { id: true } });
  if (!proj) throw new ProjectNotFoundError("Project not found.");
  return getPrisma().projectTestResult.findMany({
    where: { projectId },
    orderBy: { testedAt: "desc" },
    include: {
      milestone: { select: { id: true, title: true } },
      tester: { select: { id: true, profile: { select: { displayName: true } } } },
    },
  });
}

export async function upsertImplementation(
  projectId: string,
  userId: string,
  roles: AppRoleCode[],
  input: {
    implementingAgency?: string | undefined;
    status?: ImplementationStatus | undefined;
    plannedStartAt?: string | null | undefined;
    targetDate?: string | null | undefined;
    notes?: string | null | undefined;
  },
) {
  const ctx = await getProjectAccessContext(projectId, userId, roles);
  if (!ctx.canReviewOrApprove && !ctx.isTeamLead) {
    throw new ProjectForbiddenError();
  }

  const approved = await getPrisma().projectApproval.findFirst({
    where: { projectId, decision: ProjectApprovalDecision.APPROVED },
    select: { id: true },
  });
  if (!approved) {
    throw new ProjectConflictError("Project must have an APPROVED ProjectApproval before recording implementation.");
  }

  const saved = await getPrisma().projectImplementation.upsert({
    where: { projectId },
    create: {
      projectId,
      ownerId: userId,
      status: input.status ?? ImplementationStatus.PLANNED,
      ...(input.implementingAgency ? { implementingAgency: input.implementingAgency } : {}),
      ...(input.plannedStartAt ? { plannedStartAt: new Date(input.plannedStartAt) } : {}),
      ...(input.targetDate ? { targetDate: new Date(input.targetDate) } : {}),
      ...(input.notes ? { notes: input.notes } : {}),
      ...(input.status === ImplementationStatus.IMPLEMENTED ? { implementedAt: new Date() } : {}),
    },
    update: {
      ...(input.implementingAgency !== undefined ? { implementingAgency: input.implementingAgency } : {}),
      ...(input.status !== undefined
        ? {
            status: input.status,
            ...(input.status === ImplementationStatus.IMPLEMENTED ? { implementedAt: new Date() } : {}),
          }
        : {}),
      ...(input.plannedStartAt !== undefined ? { plannedStartAt: input.plannedStartAt ? new Date(input.plannedStartAt) : null } : {}),
      ...(input.targetDate !== undefined ? { targetDate: input.targetDate ? new Date(input.targetDate) : null } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
    },
  });

  await notifyUsers({
    userIds: ctx.project.proposal.team.members.map((m) => m.userId),
    type: NotificationType.PROJECT_UPDATE,
    title: `Project implementation update: ${ctx.project.title}`,
    body: `Implementation status is ${saved.status}.`,
    data: { projectId },
  });

  return saved;
}

export async function getImplementation(projectId: string) {
  const impl = await getPrisma().projectImplementation.findUnique({ where: { projectId } });
  if (!impl) throw new ProjectNotFoundError("Project implementation record not found.");
  return impl;
}
