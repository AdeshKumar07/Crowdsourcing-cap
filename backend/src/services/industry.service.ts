import { Prisma } from "../generated/prisma/client.js";
import {
  AppRoleCode,
  ChallengeStatus,
  CollaborationStatus,
  IndustrySupportType,
  NotificationType,
  UniversityMembershipRole,
} from "../generated/prisma/enums.js";
import { getPrisma } from "../config/database.js";
import { notifyUsers } from "./notification.service.js";

export class IndustryNotFoundError extends Error {
  constructor(message = "Industry record not found.") {
    super(message);
  }
}

export class IndustryConflictError extends Error {
  constructor(message: string) {
    super(message);
  }
}

export class IndustryForbiddenError extends Error {
  constructor(message = "You do not have permission to perform this industry action.") {
    super(message);
  }
}

export class IndustryBadRequestError extends Error {
  constructor(message: string) {
    super(message);
  }
}

type PartnerMeta = {
  kind?: "PARTNER";
  organizationType?: string | null;
  description?: string | null;
  contactInfo?: string | null;
  location?: string | null;
  expertise?: string[];
};

function parsePartnerMeta(raw: string | null | undefined): PartnerMeta {
  if (!raw) return {};
  if (raw.trim().startsWith("{")) {
    try {
      const parsed = JSON.parse(raw) as PartnerMeta;
      if (parsed && typeof parsed === "object" && parsed.kind === "PARTNER") return parsed;
    } catch {
      // ignore
    }
  }
  return {};
}

function serializePartner<
  T extends {
    id: string;
    userId: string;
    organizationName: string;
    industry: string | null;
    websiteUrl: string | null;
    verifiedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    user?: { profile?: { bio: string | null; displayName: string } | null };
  },
>(partner: T, includePrivate: boolean) {
  const meta = parsePartnerMeta(partner.user?.profile?.bio);
  return {
    id: partner.id,
    userId: partner.userId,
    organizationName: partner.organizationName,
    industry: partner.industry,
    websiteUrl: partner.websiteUrl,
    verifiedAt: partner.verifiedAt,
    createdAt: partner.createdAt,
    updatedAt: partner.updatedAt,
    organizationType: meta.organizationType ?? null,
    description: meta.description ?? null,
    location: meta.location ?? null,
    expertise: meta.expertise ?? [],
    ...(includePrivate ? { contactInfo: meta.contactInfo ?? null } : {}),
  };
}

export async function createPartner(
  actorId: string,
  roles: AppRoleCode[],
  input: {
    organizationName: string;
    organizationType?: string | undefined;
    industry?: string | undefined;
    description?: string | undefined;
    websiteUrl?: string | undefined;
    contactInfo?: string | undefined;
    location?: string | undefined;
    expertise: string[];
    ownerUserId?: string | undefined;
  },
) {
  const db = getPrisma();
  const isPlatformAdmin = roles.includes(AppRoleCode.PLATFORM_ADMIN);
  const ownerId = isPlatformAdmin && input.ownerUserId ? input.ownerUserId : actorId;

  const existing = await db.industryPartner.findUnique({ where: { userId: ownerId }, select: { id: true } });
  if (existing) {
    throw new IndustryConflictError("An industry partner profile already exists for this account.");
  }

  const meta: PartnerMeta = {
    kind: "PARTNER",
    ...(input.organizationType !== undefined ? { organizationType: input.organizationType } : {}),
    ...(input.description !== undefined ? { description: input.description } : {}),
    ...(input.contactInfo !== undefined ? { contactInfo: input.contactInfo } : {}),
    ...(input.location !== undefined ? { location: input.location } : {}),
    expertise: input.expertise,
  };

  const partner = await db.$transaction(async (tx) => {
    await tx.userProfile.upsert({
      where: { userId: ownerId },
      create: {
        userId: ownerId,
        displayName: input.organizationName.slice(0, 160),
        bio: JSON.stringify(meta),
        ...(input.websiteUrl !== undefined ? { websiteUrl: input.websiteUrl } : {}),
      },
      update: {
        bio: JSON.stringify(meta),
        ...(input.websiteUrl !== undefined ? { websiteUrl: input.websiteUrl } : {}),
      },
    });

    return tx.industryPartner.create({
      data: {
        userId: ownerId,
        organizationName: input.organizationName,
        ...(input.industry !== undefined ? { industry: input.industry } : {}),
        ...(input.websiteUrl !== undefined ? { websiteUrl: input.websiteUrl } : {}),
      },
      include: { user: { select: { profile: { select: { bio: true, displayName: true } } } } },
    });
  });

  return serializePartner(partner, true);
}

export async function listPartners(query: {
  page: number;
  pageSize: number;
  search?: string | undefined;
  organizationType?: string | undefined;
  industry?: string | undefined;
  location?: string | undefined;
  expertise?: string | undefined;
  verified: "true" | "false" | "all";
}) {
  const db = getPrisma();
  const rows = await db.industryPartner.findMany({
    where: {
      ...(query.verified === "true" ? { verifiedAt: { not: null } } : query.verified === "false" ? { verifiedAt: null } : {}),
      ...(query.search ? { organizationName: { contains: query.search, mode: "insensitive" } } : {}),
      ...(query.industry ? { industry: { contains: query.industry, mode: "insensitive" } } : {}),
    },
    orderBy: { organizationName: "asc" },
    include: {
      user: { select: { profile: { select: { bio: true, displayName: true } } } },
      _count: { select: { requests: true, supports: true } },
    },
  });

  const filtered = rows
    .map((p) => ({
      ...serializePartner(p, false),
      _count: p._count,
    }))
    .filter((p) => {
      if (query.organizationType && !(p.organizationType ?? "").toLowerCase().includes(query.organizationType.toLowerCase())) {
        return false;
      }
      if (query.location && !(p.location ?? "").toLowerCase().includes(query.location.toLowerCase())) {
        return false;
      }
      if (query.expertise && !p.expertise.some((e) => e.toLowerCase().includes(query.expertise!.toLowerCase()))) {
        return false;
      }
      return true;
    });

  const total = filtered.length;
  const start = (query.page - 1) * query.pageSize;
  return {
    data: filtered.slice(start, start + query.pageSize),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      pages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function getPartnerDetail(partnerId: string, actorId: string, roles: AppRoleCode[]) {
  const partner = await getPrisma().industryPartner.findUnique({
    where: { id: partnerId },
    include: {
      user: { select: { profile: { select: { bio: true, displayName: true } } } },
      requests: {
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { challenge: { select: { id: true, title: true, status: true } } },
      },
      supports: {
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { project: { select: { id: true, title: true, status: true } } },
      },
    },
  });
  if (!partner) throw new IndustryNotFoundError("Industry partner not found.");

  const includePrivate = partner.userId === actorId || roles.includes(AppRoleCode.PLATFORM_ADMIN);
  return {
    ...serializePartner(partner, includePrivate),
    requests: partner.requests,
    supports: partner.supports.map((s) => ({ ...s, amount: s.amount?.toString() ?? null })),
  };
}

export async function updatePartner(
  partnerId: string,
  actorId: string,
  roles: AppRoleCode[],
  input: {
    organizationName?: string | undefined;
    organizationType?: string | undefined;
    industry?: string | undefined;
    description?: string | undefined;
    websiteUrl?: string | undefined;
    contactInfo?: string | undefined;
    location?: string | undefined;
    expertise?: string[] | undefined;
    verified?: boolean | undefined;
  },
) {
  const db = getPrisma();
  const partner = await db.industryPartner.findUnique({
    where: { id: partnerId },
    include: { user: { select: { profile: { select: { bio: true } } } } },
  });
  if (!partner) throw new IndustryNotFoundError("Industry partner not found.");

  const isPlatformAdmin = roles.includes(AppRoleCode.PLATFORM_ADMIN);
  if (!isPlatformAdmin && partner.userId !== actorId) {
    throw new IndustryForbiddenError("You can only update your own partner profile.");
  }
  if (input.verified !== undefined && !isPlatformAdmin) {
    throw new IndustryForbiddenError("Only platform administrators may verify partner organizations.");
  }

  const prevMeta = parsePartnerMeta(partner.user.profile?.bio);
  const nextMeta: PartnerMeta = {
    ...prevMeta,
    kind: "PARTNER",
    ...(input.organizationType !== undefined ? { organizationType: input.organizationType } : {}),
    ...(input.description !== undefined ? { description: input.description } : {}),
    ...(input.contactInfo !== undefined ? { contactInfo: input.contactInfo } : {}),
    ...(input.location !== undefined ? { location: input.location } : {}),
    ...(input.expertise !== undefined ? { expertise: input.expertise } : {}),
  };

  const updated = await db.$transaction(async (tx) => {
    await tx.userProfile.upsert({
      where: { userId: partner.userId },
      create: {
        userId: partner.userId,
        displayName: (input.organizationName ?? partner.organizationName).slice(0, 160),
        bio: JSON.stringify(nextMeta),
      },
      update: { bio: JSON.stringify(nextMeta) },
    });

    return tx.industryPartner.update({
      where: { id: partnerId },
      data: {
        ...(input.organizationName !== undefined ? { organizationName: input.organizationName } : {}),
        ...(input.industry !== undefined ? { industry: input.industry } : {}),
        ...(input.websiteUrl !== undefined ? { websiteUrl: input.websiteUrl } : {}),
        ...(input.verified !== undefined ? { verifiedAt: input.verified ? new Date() : null } : {}),
      },
      include: { user: { select: { profile: { select: { bio: true, displayName: true } } } } },
    });
  });

  return serializePartner(updated, true);
}

export async function createCollaborationRequest(
  actorId: string,
  input: { challengeId: string; supportType: IndustrySupportType; details: string },
) {
  const db = getPrisma();
  const partner = await db.industryPartner.findUnique({ where: { userId: actorId }, select: { id: true } });
  if (!partner) {
    throw new IndustryBadRequestError("Create an industry partner profile before submitting collaboration requests.");
  }

  const challenge = await db.challenge.findUnique({
    where: { id: input.challengeId },
    select: { id: true, status: true, title: true },
  });
  if (!challenge || (challenge.status !== ChallengeStatus.APPROVED && challenge.status !== ChallengeStatus.IN_PROGRESS)) {
    throw new IndustryBadRequestError("Collaboration requests can only target APPROVED or IN_PROGRESS challenges.");
  }

  const created = await db.collaborationRequest.create({
    data: {
      partnerId: partner.id,
      challengeId: challenge.id,
      requestedById: actorId,
      supportType: input.supportType,
      details: input.details,
      status: CollaborationStatus.REQUESTED,
    },
    include: {
      partner: { select: { id: true, organizationName: true, industry: true } },
      challenge: { select: { id: true, title: true, status: true } },
    },
  });

  const teams = await db.projectTeam.findMany({
    where: { challengeId: challenge.id },
    select: { universityId: true },
  });
  if (teams.length) {
    const admins = await db.universityMembership.findMany({
      where: {
        universityId: { in: teams.map((t) => t.universityId) },
        role: UniversityMembershipRole.ADMINISTRATOR,
        leftAt: null,
      },
      select: { userId: true },
    });
    await notifyUsers({
      userIds: admins.map((a) => a.userId),
      type: NotificationType.COLLABORATION_UPDATE,
      title: `New industry collaboration request: ${challenge.title}`,
      body: `${created.partner.organizationName} offered ${input.supportType.replaceAll("_", " ")}.`,
      data: { collaborationId: created.id, challengeId: challenge.id },
    });
  }

  return created;
}

export async function listCollaborations(
  actorId: string,
  roles: AppRoleCode[],
  query: {
    page: number;
    pageSize: number;
    partnerId?: string | undefined;
    challengeId?: string | undefined;
    supportType?: IndustrySupportType | undefined;
    status?: CollaborationStatus | undefined;
  },
) {
  const db = getPrisma();
  const isAdmin = roles.some((r) => r === AppRoleCode.PLATFORM_ADMIN || r === AppRoleCode.UNIVERSITY_ADMIN);
  const myPartner = !isAdmin
    ? await db.industryPartner.findUnique({ where: { userId: actorId }, select: { id: true } })
    : null;

  const where: Prisma.CollaborationRequestWhereInput = {
    ...(!isAdmin ? { partnerId: myPartner?.id ?? "00000000-0000-0000-0000-000000000000" } : {}),
    ...(query.partnerId ? { partnerId: query.partnerId } : {}),
    ...(query.challengeId ? { challengeId: query.challengeId } : {}),
    ...(query.supportType ? { supportType: query.supportType } : {}),
    ...(query.status ? { status: query.status } : {}),
  };

  const [total, data] = await Promise.all([
    db.collaborationRequest.count({ where }),
    db.collaborationRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: {
        partner: { select: { id: true, organizationName: true, industry: true, verifiedAt: true } },
        challenge: { select: { id: true, title: true, status: true } },
      },
    }),
  ]);

  return {
    data,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      pages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function getCollaborationDetail(id: string, actorId: string, roles: AppRoleCode[]) {
  const collab = await getPrisma().collaborationRequest.findUnique({
    where: { id },
    include: {
      partner: { select: { id: true, userId: true, organizationName: true, industry: true, websiteUrl: true, verifiedAt: true } },
      challenge: { select: { id: true, title: true, status: true, priority: true } },
      requestedBy: { select: { id: true, profile: { select: { displayName: true } } } },
    },
  });
  if (!collab) throw new IndustryNotFoundError("Collaboration request not found.");
  const isStaff = roles.some((r) => r === AppRoleCode.PLATFORM_ADMIN || r === AppRoleCode.UNIVERSITY_ADMIN);
  if (!isStaff && collab.partner.userId !== actorId) {
    throw new IndustryForbiddenError();
  }
  return collab;
}

async function assertCanReviewCollaboration(challengeId: string, actorId: string, roles: AppRoleCode[]) {
  if (roles.includes(AppRoleCode.PLATFORM_ADMIN)) return;
  if (!roles.includes(AppRoleCode.UNIVERSITY_ADMIN)) {
    throw new IndustryForbiddenError("Only university administrators or platform administrators may review collaborations.");
  }
  const db = getPrisma();
  const uniAdminMemberships = await db.universityMembership.findMany({
    where: { userId: actorId, role: UniversityMembershipRole.ADMINISTRATOR, leftAt: null },
    select: { universityId: true },
  });
  const uniIds = uniAdminMemberships.map((m) => m.universityId);
  if (!uniIds.length) throw new IndustryForbiddenError("No active university administrator membership found.");

  const linked = await db.projectTeam.findFirst({
    where: { challengeId, universityId: { in: uniIds } },
    select: { id: true },
  });
  const aiMatched = !linked
    ? await db.aIUniversityMatch.findFirst({
        where: { challengeId, universityId: { in: uniIds } },
        select: { id: true },
      })
    : null;
  if (!linked && !aiMatched) {
    throw new IndustryForbiddenError("You may only review collaborations for challenges linked to your university.");
  }
}

export async function decideCollaboration(
  id: string,
  actorId: string,
  roles: AppRoleCode[],
  targetStatus: CollaborationStatus,
  message?: string,
) {
  const db = getPrisma();
  const existing = await db.collaborationRequest.findUnique({
    where: { id },
    select: { id: true, status: true, challengeId: true, requestedById: true, challenge: { select: { title: true } } },
  });
  if (!existing) throw new IndustryNotFoundError("Collaboration request not found.");

  await assertCanReviewCollaboration(existing.challengeId, actorId, roles);

  if (existing.status !== CollaborationStatus.REQUESTED && existing.status !== CollaborationStatus.UNDER_REVIEW) {
    throw new IndustryConflictError(`Collaboration cannot be updated from ${existing.status} status.`);
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.collaborationRequest.update({
      where: { id },
      data: { status: targetStatus, reviewedAt: new Date() },
      include: {
        partner: { select: { id: true, organizationName: true } },
        challenge: { select: { id: true, title: true } },
      },
    });

    await tx.notification.create({
      data: {
        userId: existing.requestedById,
        type: NotificationType.COLLABORATION_UPDATE,
        title: `Collaboration ${targetStatus.toLowerCase()}: ${existing.challenge.title}`,
        ...(message ? { body: message } : {}),
        data: { collaborationId: id, status: targetStatus, challengeId: existing.challengeId },
      },
    });

    return updated;
  });
}

export async function createPartnerSupport(
  actorId: string,
  input: {
    projectId: string;
    supportType: IndustrySupportType;
    description?: string | undefined;
    amount?: number | undefined;
    currency?: string | undefined;
    startsAt?: string | undefined;
    endsAt?: string | undefined;
  },
) {
  const db = getPrisma();
  const partner = await db.industryPartner.findUnique({ where: { userId: actorId }, select: { id: true } });
  if (!partner) throw new IndustryBadRequestError("Create an industry partner profile before recording support.");

  const project = await db.project.findUnique({ where: { id: input.projectId }, select: { id: true } });
  if (!project) throw new IndustryBadRequestError("Target project not found.");

  const created = await db.partnerSupport.create({
    data: {
      partnerId: partner.id,
      projectId: project.id,
      supportType: input.supportType,
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.amount !== undefined ? { amount: new Prisma.Decimal(input.amount.toFixed(2)) } : {}),
      ...(input.currency !== undefined ? { currency: input.currency } : {}),
      ...(input.startsAt !== undefined ? { startsAt: new Date(input.startsAt) } : {}),
      ...(input.endsAt !== undefined ? { endsAt: new Date(input.endsAt) } : {}),
    },
    include: {
      partner: { select: { id: true, organizationName: true } },
      project: { select: { id: true, title: true, status: true } },
    },
  });

  return { ...created, amount: created.amount?.toString() ?? null };
}

export async function listPartnerSupports(query: {
  page: number;
  pageSize: number;
  partnerId?: string | undefined;
  projectId?: string | undefined;
  supportType?: IndustrySupportType | undefined;
}) {
  const db = getPrisma();
  const where: Prisma.PartnerSupportWhereInput = {
    ...(query.partnerId ? { partnerId: query.partnerId } : {}),
    ...(query.projectId ? { projectId: query.projectId } : {}),
    ...(query.supportType ? { supportType: query.supportType } : {}),
  };

  const [total, rows] = await Promise.all([
    db.partnerSupport.count({ where }),
    db.partnerSupport.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: {
        partner: { select: { id: true, organizationName: true } },
        project: { select: { id: true, title: true, status: true } },
      },
    }),
  ]);

  return {
    data: rows.map((r) => ({ ...r, amount: r.amount?.toString() ?? null })),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      pages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function updatePartnerSupport(
  supportId: string,
  actorId: string,
  roles: AppRoleCode[],
  input: {
    supportType?: IndustrySupportType | undefined;
    description?: string | undefined;
    amount?: number | undefined;
    currency?: string | undefined;
    startsAt?: string | undefined;
    endsAt?: string | undefined;
  },
) {
  const db = getPrisma();
  const existing = await db.partnerSupport.findUnique({
    where: { id: supportId },
    include: { partner: { select: { userId: true } } },
  });
  if (!existing) throw new IndustryNotFoundError("Partner support record not found.");
  if (!roles.includes(AppRoleCode.PLATFORM_ADMIN) && existing.partner.userId !== actorId) {
    throw new IndustryForbiddenError("You can only update your own support records.");
  }

  const updated = await db.partnerSupport.update({
    where: { id: supportId },
    data: {
      ...(input.supportType !== undefined ? { supportType: input.supportType } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.amount !== undefined ? { amount: new Prisma.Decimal(input.amount.toFixed(2)) } : {}),
      ...(input.currency !== undefined ? { currency: input.currency } : {}),
      ...(input.startsAt !== undefined ? { startsAt: new Date(input.startsAt) } : {}),
      ...(input.endsAt !== undefined ? { endsAt: new Date(input.endsAt) } : {}),
    },
    include: {
      partner: { select: { id: true, organizationName: true } },
      project: { select: { id: true, title: true, status: true } },
    },
  });

  return { ...updated, amount: updated.amount?.toString() ?? null };
}

export async function listIndustryOpportunities() {
  const db = getPrisma();
  const [challenges, projects] = await Promise.all([
    db.challenge.findMany({
      where: { status: { in: [ChallengeStatus.APPROVED, ChallengeStatus.IN_PROGRESS] } },
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        priority: true,
        category: { select: { id: true, name: true } },
        location: { select: { city: true, region: true, country: true } },
      },
    }),
    db.project.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        proposal: {
          select: {
            team: { select: { name: true, university: { select: { name: true } } } },
          },
        },
      },
    }),
  ]);

  return { challenges, projects };
}
