import type { Request, Response } from "express";
import { AppRoleCode } from "../generated/prisma/enums.js";
import {
  addReviewComment,
  approveChallenge,
  getGovernmentChallengeDetail,
  listGovernmentChallenges,
  listReviewComments,
  rejectChallenge,
  requestChallengeChanges,
  startChallengeReview,
} from "../services/government-review.service.js";
import {
  approveChallengeSchema,
  createReviewCommentSchema,
  governmentChallengeIdSchema,
  listGovernmentChallengesSchema,
  rejectChallengeSchema,
  requestChangesSchema,
} from "../validators/government-review.validator.js";

const staffRoles: AppRoleCode[] = [AppRoleCode.GOVERNMENT_REVIEWER, AppRoleCode.PLATFORM_ADMIN];

export async function listQueue(request: Request, response: Response): Promise<void> {
  const query = listGovernmentChallengesSchema.parse(request.query);
  const result = await listGovernmentChallenges(query);
  response.status(200).json(result);
}

export async function getDetail(request: Request, response: Response): Promise<void> {
  const { id } = governmentChallengeIdSchema.parse(request.params);
  const data = await getGovernmentChallengeDetail(id);
  response.status(200).json({ data });
}

export async function startReview(request: Request, response: Response): Promise<void> {
  const { id } = governmentChallengeIdSchema.parse(request.params);
  const data = await startChallengeReview(id, request.auth!.userId);
  response.status(200).json({ data });
}

export async function approve(request: Request, response: Response): Promise<void> {
  const { id } = governmentChallengeIdSchema.parse(request.params);
  const input = approveChallengeSchema.parse(request.body ?? {});
  const data = await approveChallenge(id, request.auth!.userId, input);
  response.status(200).json({ data });
}

export async function reject(request: Request, response: Response): Promise<void> {
  const { id } = governmentChallengeIdSchema.parse(request.params);
  const input = rejectChallengeSchema.parse(request.body);
  const data = await rejectChallenge(id, request.auth!.userId, input);
  response.status(200).json({ data });
}

export async function requestChanges(request: Request, response: Response): Promise<void> {
  const { id } = governmentChallengeIdSchema.parse(request.params);
  const input = requestChangesSchema.parse(request.body);
  const data = await requestChallengeChanges(id, request.auth!.userId, input);
  response.status(200).json({ data });
}

export async function postComment(request: Request, response: Response): Promise<void> {
  const { id } = governmentChallengeIdSchema.parse(request.params);
  const input = createReviewCommentSchema.parse(request.body);
  const data = await addReviewComment(id, request.auth!.userId, input);
  response.status(201).json({ data });
}

export async function getComments(request: Request, response: Response): Promise<void> {
  const { id } = governmentChallengeIdSchema.parse(request.params);
  const includeInternal = request.auth!.roles.some((role) => staffRoles.includes(role));
  const data = await listReviewComments(id, includeInternal);
  response.status(200).json({ data });
}
