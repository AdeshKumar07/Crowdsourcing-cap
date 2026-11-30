import { Prisma } from "../generated/prisma/client.js";
import {
  ChallengePriority,
  ChallengeStatus,
  NotificationType,
  ReviewDecision,
} from "../generated/prisma/enums.js";
import { getPrisma } from "../config/database.js";
import type {
  ApproveChallengeInput,
  CreateReviewCommentInput,
  ListGovernmentChallengesInput,
  RejectChallengeInput,
  RequestChangesInput,
} from "../validators/government-review.validator.js";

export class ReviewNotFoundError extends Error {
  constructor(message = "Challenge not found.") {
    super(message);
  }
}

export class ReviewConflictError extends Error {
  constructor(message: string) {
    super(message);
  }
}

export class ReviewForbiddenError extends Error {
  constructor(message: string) {
    super(message);
  }
}

const governmentChallengeInclude = {
  category: { select: { id: true, name: true, slug: true } },
  creator: { select: { id: true, email: true, profile: { select: { displayName: true, city: true, region: true, country: true } } } },
  assignedReviewer: { select: { id: true, profile: { select: { displayName: true } } } },
  location: true,
  tags: { include: { tag: { select: { id: true, name: true, slug: true } } } },
  attachments: { select: { id: true, fileName: true, mediaType: true, sizeBytes: true, createdAt: true } },
  statusHistory: {
    orderBy: { createdAt: "asc" as const },
    include: { changedBy: { select: { id: true, profile: { select: { displayName: true } } } } },
  },
  reviews: {
    orderBy: { createdAt: "desc" as const },
    include: {
      reviewer: { select: { id: true, profile: { select: { displayName: true } } } },
      comments: {
        orderBy: { createdAt: "asc" as const },
        include: { author: { select: { id: true, profile: { select: { displayName: true } } } } },
      },
    },
  },
  comments: {
    orderBy: { createdAt: "asc" as const },
    include: { author: { select: { id: true, profile: { select: { displayName: true } } } } },
  },
} as const;

function serializeChallenge<T extends { attachments: { sizeBytes: bigint }[] }>(challenge: T) {
  return {
    ...challenge,
    attachments: challenge.attachments.map((a) => ({ ...a, sizeBytes: a.sizeBytes.toString() })),
  };
}

export async function listGovernmentChallenges(query: ListGovernmentChallengesInput) {
  const db = getPrisma();
  const where: Prisma.ChallengeWhereInput = {
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.priority ? { priority: query.priority } : {}),
    ...(query.reviewDecision ? { reviews: { some: { decision: query.reviewDecision } } } : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: "insensitive" } },
            { description: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [total, items, statusCounts] = await Promise.all([
    db.challenge.count({ where }),
    db.challenge.findMany({
      where,
      include: {
        category: { select: { id: true, name: true, slug: true } },
        creator: { select: { id: true, profile: { select: { displayName: true } } } },
        assignedReviewer: { select: { id: true, profile: { select: { displayName: true } } } },
        location: true,
        reviews: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { id: true, decision: true, reviewedAt: true },
        },
      },
      orderBy: [{ submittedAt: query.sort === "newest" ? "desc" : "asc" }, { createdAt: query.sort === "newest" ? "desc" : "asc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    db.challenge.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);

  const counts = new Map<ChallengeStatus, number>(statusCounts.map((row) => [row.status, row._count._all]));
  const submitted = counts.get(ChallengeStatus.SUBMITTED) ?? 0;
  const underReview = counts.get(ChallengeStatus.UNDER_REVIEW) ?? 0;
  const approved = counts.get(ChallengeStatus.APPROVED) ?? 0;
  const rejected = counts.get(ChallengeStatus.REJECTED) ?? 0;
  const needsInformation = counts.get(ChallengeStatus.NEEDS_INFORMATION) ?? 0;
  const totalNonDraft =
    submitted +
    underReview +
    approved +
    rejected +
    needsInformation +
    (counts.get(ChallengeStatus.IN_PROGRESS) ?? 0) +
    (counts.get(ChallengeStatus.COMPLETED) ?? 0);

  return {
    data: items,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      pages: Math.ceil(total / query.pageSize),
    },
    summary: {
      totalSubmitted: totalNonDraft,
      pendingReviews: submitted + underReview,
      approved,
      rejected,
      needsInformation,
    },
  };
}

export async function getGovernmentChallengeDetail(challengeId: string) {
  const challenge = await getPrisma().challenge.findUnique({
    where: { id: challengeId },
    include: governmentChallengeInclude,
  });
  if (!challenge) {
    throw new ReviewNotFoundError();
  }
  return serializeChallenge(challenge);
}

export async function startChallengeReview(challengeId: string, reviewerId: string) {
  const db = getPrisma();
  const existing = await db.challenge.findUnique({
    where: { id: challengeId },
    select: { id: true, creatorId: true, status: true },
  });
  if (!existing) throw new ReviewNotFoundError();
  if (existing.creatorId === reviewerId) {
    throw new ReviewForbiddenError("You cannot review your own submitted challenge.");
  }
  if (existing.status !== ChallengeStatus.SUBMITTED) {
    throw new ReviewConflictError("Only SUBMITTED challenges can be moved to UNDER_REVIEW.");
  }

  return db.$transaction(async (tx) => {
    await tx.challenge.update({
      where: { id: challengeId },
      data: { status: ChallengeStatus.UNDER_REVIEW, assignedReviewerId: reviewerId },
    });
    await tx.challengeReview.create({
      data: {
        challengeId,
        reviewerId,
        decision: ReviewDecision.PENDING,
      },
    });
    await tx.challengeStatusHistory.create({
      data: {
        challengeId,
        fromStatus: ChallengeStatus.SUBMITTED,
        toStatus: ChallengeStatus.UNDER_REVIEW,
        changedById: reviewerId,
        reason: "Review started by government reviewer.",
      },
    });
    const updated = await tx.challenge.findUniqueOrThrow({
      where: { id: challengeId },
      include: governmentChallengeInclude,
    });
    return serializeChallenge(updated);
  });
}

async function applyReviewDecision(params: {
  challengeId: string;
  reviewerId: string;
  targetStatus: ChallengeStatus;
  decision: ReviewDecision;
  reason?: string;
  priority?: ChallengePriority;
  notificationTitle: string;
  notificationBody?: string;
}) {
  const db = getPrisma();
  const existing = await db.challenge.findUnique({
    where: { id: params.challengeId },
    select: { id: true, creatorId: true, status: true, title: true },
  });
  if (!existing) throw new ReviewNotFoundError();
  if (existing.creatorId === params.reviewerId) {
    throw new ReviewForbiddenError("You cannot review your own submitted challenge.");
  }
  if (existing.status !== ChallengeStatus.UNDER_REVIEW) {
    throw new ReviewConflictError("Challenge must be UNDER_REVIEW before submitting a review decision.");
  }

  const now = new Date();
  return db.$transaction(async (tx) => {
    await tx.challenge.update({
      where: { id: params.challengeId },
      data: {
        status: params.targetStatus,
        assignedReviewerId: params.reviewerId,
        ...(params.priority ? { priority: params.priority } : {}),
      },
    });

    const pendingReview = await tx.challengeReview.findFirst({
      where: { challengeId: params.challengeId, decision: ReviewDecision.PENDING },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });

    if (pendingReview) {
      await tx.challengeReview.update({
        where: { id: pendingReview.id },
        data: {
          reviewerId: params.reviewerId,
          decision: params.decision,
          ...(params.reason !== undefined ? { summary: params.reason } : {}),
          reviewedAt: now,
        },
      });
    } else {
      await tx.challengeReview.create({
        data: {
          challengeId: params.challengeId,
          reviewerId: params.reviewerId,
          decision: params.decision,
          ...(params.reason !== undefined ? { summary: params.reason } : {}),
          reviewedAt: now,
        },
      });
    }

    await tx.challengeStatusHistory.create({
      data: {
        challengeId: params.challengeId,
        fromStatus: existing.status,
        toStatus: params.targetStatus,
        changedById: params.reviewerId,
        ...(params.reason !== undefined ? { reason: params.reason } : {}),
      },
    });

    await tx.notification.create({
      data: {
        userId: existing.creatorId,
        type: NotificationType.REVIEW_UPDATE,
        title: params.notificationTitle,
        ...(params.notificationBody ? { body: params.notificationBody } : {}),
        data: { challengeId: params.challengeId, status: params.targetStatus },
      },
    });

    const updated = await tx.challenge.findUniqueOrThrow({
      where: { id: params.challengeId },
      include: governmentChallengeInclude,
    });
    return serializeChallenge(updated);
  });
}

export async function approveChallenge(challengeId: string, reviewerId: string, input: ApproveChallengeInput) {
  return applyReviewDecision({
    challengeId,
    reviewerId,
    targetStatus: ChallengeStatus.APPROVED,
    decision: ReviewDecision.APPROVED,
    ...(input.summary ? { reason: input.summary } : { reason: "Challenge approved by government reviewer." }),
    ...(input.priority ? { priority: input.priority } : {}),
    notificationTitle: "Your challenge was approved",
    ...(input.summary ? { notificationBody: input.summary } : {}),
  });
}

export async function rejectChallenge(challengeId: string, reviewerId: string, input: RejectChallengeInput) {
  return applyReviewDecision({
    challengeId,
    reviewerId,
    targetStatus: ChallengeStatus.REJECTED,
    decision: ReviewDecision.REJECTED,
    reason: input.reason,
    notificationTitle: "Your challenge was rejected",
    notificationBody: input.reason,
  });
}

export async function requestChallengeChanges(challengeId: string, reviewerId: string, input: RequestChangesInput) {
  return applyReviewDecision({
    challengeId,
    reviewerId,
    targetStatus: ChallengeStatus.NEEDS_INFORMATION,
    decision: ReviewDecision.NEEDS_INFORMATION,
    reason: input.message,
    notificationTitle: "Corrections requested for your challenge",
    notificationBody: input.message,
  });
}

export async function addReviewComment(challengeId: string, authorId: string, input: CreateReviewCommentInput) {
  const db = getPrisma();
  const challenge = await db.challenge.findUnique({
    where: { id: challengeId },
    select: { id: true },
  });
  if (!challenge) throw new ReviewNotFoundError();

  return db.comment.create({
    data: {
      challengeId,
      authorId,
      body: input.body,
      isInternal: input.isInternal,
    },
    include: {
      author: { select: { id: true, profile: { select: { displayName: true } } } },
    },
  });
}

export async function listReviewComments(challengeId: string, includeInternal: boolean) {
  const db = getPrisma();
  const challenge = await db.challenge.findUnique({
    where: { id: challengeId },
    select: { id: true },
  });
  if (!challenge) throw new ReviewNotFoundError();

  return db.comment.findMany({
    where: {
      challengeId,
      ...(includeInternal ? {} : { isInternal: false }),
    },
    orderBy: { createdAt: "asc" },
    include: {
      author: { select: { id: true, profile: { select: { displayName: true } } } },
    },
  });
}
