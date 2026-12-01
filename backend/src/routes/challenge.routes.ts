import { Router } from "express";
import { Prisma } from "../generated/prisma/client.js";
import { AppRoleCode, ChallengeStatus, NotificationType } from "../generated/prisma/enums.js";
import { getPrisma } from "../config/database.js";
import { storageConfigured } from "../config/env.js";
import { authenticate } from "../middlewares/authenticate.js";
import { authorizeRoles } from "../middlewares/authorize-roles.js";
import { ALLOWED_ATTACHMENT_MEDIA_TYPES, MAX_ATTACHMENT_SIZE_BYTES } from "../validators/attachment.validator.js";
import { challengeIdSchema, createChallengeSchema, listChallengesSchema, updateChallengeSchema } from "../validators/challenge.validator.js";
import { triggerBackgroundAiAnalysis } from "../services/ai.service.js";
import { notifyUser } from "../services/notification.service.js";
import { attachmentRouter } from "./attachment.routes.js";

export const challengeRouter = Router();
const publicStatuses: ChallengeStatus[] = [ChallengeStatus.APPROVED, ChallengeStatus.IN_PROGRESS, ChallengeStatus.COMPLETED];
const staffRoles: AppRoleCode[] = [AppRoleCode.GOVERNMENT_REVIEWER, AppRoleCode.PLATFORM_ADMIN];
const challengeInclude = {
  category: { select: { id: true, name: true, slug: true } },
  creator: { select: { id: true, profile: { select: { displayName: true } } } },
  location: true,
  tags: { include: { tag: { select: { id: true, name: true, slug: true } } } },
  attachments: { select: { id: true, fileName: true, mediaType: true, sizeBytes: true, createdAt: true } },
  statusHistory: { orderBy: { createdAt: "asc" as const }, include: { changedBy: { select: { profile: { select: { displayName: true } } } } } },
};

function canSeeAll(roles: AppRoleCode[]): boolean {
  return roles.some((role) => staffRoles.includes(role));
}

function tagSlug(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100);
}

async function upsertTags(tx: Prisma.TransactionClient, names: string[]): Promise<{ tagId: string }[]> {
  const unique = [...new Map(names.map((name) => [tagSlug(name), name.trim()])).entries()].filter(([slug]) => slug);
  const rows = await Promise.all(unique.map(([slug, name]) => tx.tag.upsert({ where: { slug }, create: { slug, name }, update: {} })));
  return rows.map((tag) => ({ tagId: tag.id }));
}

async function saveLocation(tx: Prisma.TransactionClient, challengeId: string, location: {
  address?: string | undefined; city?: string | undefined; region?: string | undefined; country: string; postalCode?: string | undefined; latitude?: number | undefined; longitude?: number | undefined; metadata?: Record<string, unknown> | undefined;
}): Promise<void> {
  const data = {
    country: location.country,
    ...(location.address !== undefined ? { address: location.address } : {}),
    ...(location.city !== undefined ? { city: location.city } : {}),
    ...(location.region !== undefined ? { region: location.region } : {}),
    ...(location.postalCode !== undefined ? { postalCode: location.postalCode } : {}),
    ...(location.latitude !== undefined ? { latitude: location.latitude } : {}),
    ...(location.longitude !== undefined ? { longitude: location.longitude } : {}),
    ...(location.metadata !== undefined ? { metadata: location.metadata as Prisma.InputJsonValue } : {}),
  };
  await tx.challengeLocation.upsert({
    where: { challengeId },
    create: { challengeId, ...data },
    update: data,
  });
}

function notFound(response: import("express").Response): void {
  response.status(404).json({ error: { message: "Challenge not found." } });
}

function safeChallenge<T extends { attachments: { sizeBytes: bigint }[] }>(challenge: T) {
  return { ...challenge, attachments: challenge.attachments.map((attachment) => ({ ...attachment, sizeBytes: attachment.sizeBytes.toString() })) };
}

challengeRouter.use(authenticate);

challengeRouter.get("/categories", async (_request, response, next) => {
  try {
    const categories = await getPrisma().challengeCategory.findMany({ where: { isActive: true }, select: { id: true, name: true, slug: true, description: true }, orderBy: { name: "asc" } });
    response.set("Cache-Control", "public, max-age=300");
    response.json({ data: categories });
  } catch (error) { next(error); }
});

challengeRouter.get("/storage-status", (_request, response) => {
  response.json({
    data: {
      configured: storageConfigured,
      maxSizeBytes: MAX_ATTACHMENT_SIZE_BYTES,
      allowedMediaTypes: ALLOWED_ATTACHMENT_MEDIA_TYPES,
    },
  });
});

challengeRouter.use("/:id/attachments", attachmentRouter);

challengeRouter.post("/", authorizeRoles(AppRoleCode.CITIZEN), async (request, response, next) => {
  try {
    const input = createChallengeSchema.parse(request.body);
    const db = getPrisma();
    const category = await db.challengeCategory.findFirst({ where: { id: input.categoryId, isActive: true }, select: { id: true } });
    if (!category) { response.status(400).json({ error: { message: "Choose an active challenge category." } }); return; }
    const challenge = await db.$transaction(async (tx) => {
      const created = await tx.challenge.create({ data: {
        title: input.title, description: input.description, categoryId: input.categoryId,
        creatorId: request.auth!.userId, source: "CITIZEN", priority: "MEDIUM", status: "SUBMITTED", submittedAt: new Date(),
      } });
      if (input.location) await saveLocation(tx, created.id, input.location);
      const tags = await upsertTags(tx, input.tags);
      if (tags.length) await tx.challengeTag.createMany({ data: tags.map((tag) => ({ challengeId: created.id, ...tag })) });
      await tx.challengeStatusHistory.create({ data: { challengeId: created.id, fromStatus: null, toStatus: ChallengeStatus.SUBMITTED, changedById: request.auth!.userId, reason: "Challenge submitted by its creator." } });
      return tx.challenge.findUniqueOrThrow({ where: { id: created.id }, include: challengeInclude });
    });
    triggerBackgroundAiAnalysis(challenge.id);
    void notifyUser({
      userId: request.auth!.userId,
      type: NotificationType.CHALLENGE_UPDATE,
      title: `Challenge submitted: ${challenge.title}`,
      body: "Your societal challenge is now queued for government review.",
      data: { challengeId: challenge.id, status: challenge.status },
    });
    response.status(201).json({ data: safeChallenge(challenge) });
  } catch (error) { next(error); }
});

challengeRouter.get("/", async (request, response, next) => {
  try {
    const query = listChallengesSchema.parse(request.query);
    const roles = request.auth!.roles;
    const ownOnly = query.mine === "true";
    const visibility: Prisma.ChallengeWhereInput = ownOnly
      ? { creatorId: request.auth!.userId }
      : canSeeAll(roles)
        ? {}
        : { OR: [{ creatorId: request.auth!.userId }, { status: { in: publicStatuses } }] };
    const where: Prisma.ChallengeWhereInput = {
      AND: [visibility, {
        ...(query.categoryId ? { categoryId: query.categoryId } : {}),
        ...(query.status ? { status: query.status } : {}),
        ...(query.priority ? { priority: query.priority } : {}),
        ...(query.search ? { OR: [{ title: { contains: query.search, mode: "insensitive" } }, { description: { contains: query.search, mode: "insensitive" } }] } : {}),
        ...(query.location ? { location: { is: { OR: ["city", "region", "country", "address"].map((field) => ({ [field]: { contains: query.location, mode: "insensitive" } })) } } } : {}),
      }],
    };
    const db = getPrisma();
    const [total, data] = await Promise.all([
      db.challenge.count({ where }),
      db.challenge.findMany({ where, include: challengeInclude, orderBy: { createdAt: query.sort === "newest" ? "desc" : "asc" }, skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
    ]);
    response.json({ data: data.map(safeChallenge), pagination: { page: query.page, pageSize: query.pageSize, total, pages: Math.ceil(total / query.pageSize) } });
  } catch (error) { next(error); }
});

challengeRouter.get("/:id", async (request, response, next) => {
  try {
    const { id } = challengeIdSchema.parse(request.params);
    const challenge = await getPrisma().challenge.findUnique({ where: { id }, include: challengeInclude });
    if (!challenge || (!canSeeAll(request.auth!.roles) && challenge.creatorId !== request.auth!.userId && !publicStatuses.includes(challenge.status))) { notFound(response); return; }
    response.json({ data: safeChallenge(challenge) });
  } catch (error) { next(error); }
});

challengeRouter.patch("/:id", async (request, response, next) => {
  try {
    const { id } = challengeIdSchema.parse(request.params);
    const input = updateChallengeSchema.parse(request.body);
    const db = getPrisma();
    const existing = await db.challenge.findUnique({ where: { id }, select: { id: true, creatorId: true, status: true } });
    if (!existing) { notFound(response); return; }
    if (existing.creatorId !== request.auth!.userId || !request.auth!.roles.includes(AppRoleCode.CITIZEN)) { response.status(403).json({ error: { message: "Only the challenge creator may edit it." } }); return; }
    if (existing.status !== ChallengeStatus.DRAFT && existing.status !== ChallengeStatus.NEEDS_INFORMATION) { response.status(409).json({ error: { message: "This challenge cannot be edited in its current workflow status." } }); return; }
    if (input.categoryId && !await db.challengeCategory.findFirst({ where: { id: input.categoryId, isActive: true }, select: { id: true } })) { response.status(400).json({ error: { message: "Choose an active challenge category." } }); return; }
    const updated = await db.$transaction(async (tx) => {
      await tx.challenge.update({ where: { id }, data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.categoryId !== undefined ? { category: { connect: { id: input.categoryId } } } : {}),
      } });
      if (input.location) await saveLocation(tx, id, input.location);
      if (input.tags) {
        await tx.challengeTag.deleteMany({ where: { challengeId: id } });
        const tags = await upsertTags(tx, input.tags);
        if (tags.length) await tx.challengeTag.createMany({ data: tags.map((tag) => ({ challengeId: id, ...tag })) });
      }
      return tx.challenge.findUniqueOrThrow({ where: { id }, include: challengeInclude });
    });
    response.json({ data: safeChallenge(updated) });
  } catch (error) { next(error); }
});

challengeRouter.delete("/:id", async (request, response, next) => {
  try {
    const { id } = challengeIdSchema.parse(request.params);
    const db = getPrisma();
    const existing = await db.challenge.findUnique({ where: { id }, select: { id: true, creatorId: true, status: true } });
    if (!existing) { notFound(response); return; }
    if (existing.creatorId !== request.auth!.userId || !request.auth!.roles.includes(AppRoleCode.CITIZEN)) { response.status(403).json({ error: { message: "Only the challenge creator may archive it." } }); return; }
    if (existing.status !== ChallengeStatus.DRAFT && existing.status !== ChallengeStatus.SUBMITTED) { response.status(409).json({ error: { message: "This challenge cannot be archived in its current workflow status." } }); return; }
    await db.$transaction(async (tx) => {
      await tx.challenge.update({ where: { id }, data: { status: ChallengeStatus.ARCHIVED } });
      await tx.challengeStatusHistory.create({ data: { challengeId: id, fromStatus: existing.status, toStatus: ChallengeStatus.ARCHIVED, changedById: request.auth!.userId, reason: "Archived by its creator." } });
    });
    response.status(204).end();
  } catch (error) { next(error); }
});

challengeRouter.post("/:id/resubmit", authorizeRoles(AppRoleCode.CITIZEN), async (request, response, next) => {
  try {
    const { id } = challengeIdSchema.parse(request.params);
    const db = getPrisma();
    const existing = await db.challenge.findUnique({ where: { id }, select: { id: true, creatorId: true, status: true } });
    if (!existing) { notFound(response); return; }
    if (existing.creatorId !== request.auth!.userId) { response.status(403).json({ error: { message: "Only the challenge creator may resubmit it." } }); return; }
    if (existing.status !== ChallengeStatus.NEEDS_INFORMATION) { response.status(409).json({ error: { message: "Only challenges requiring information can be resubmitted." } }); return; }
    const updated = await db.$transaction(async (tx) => {
      await tx.challenge.update({ where: { id }, data: { status: ChallengeStatus.SUBMITTED, submittedAt: new Date() } });
      await tx.challengeStatusHistory.create({ data: { challengeId: id, fromStatus: existing.status, toStatus: ChallengeStatus.SUBMITTED, changedById: request.auth!.userId, reason: "Resubmitted by its creator after updates." } });
      return tx.challenge.findUniqueOrThrow({ where: { id }, include: challengeInclude });
    });
    response.status(200).json({ data: safeChallenge(updated) });
  } catch (error) { next(error); }
});

