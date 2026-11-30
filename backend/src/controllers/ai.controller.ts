import type { Request, Response } from "express";
import { AIReviewState, AppRoleCode } from "../generated/prisma/enums.js";
import { getPrisma } from "../config/database.js";
import {
  AiForbiddenError,
  AiNotFoundError,
  chatWithPlatformAssistant,
  decideClassificationReview,
  decideDuplicateReview,
  decideUniversityMatchReview,
  detectChallengeDuplicates,
  getChallengeAiInsights,
  recommendChallengeUniversities,
  runChallengeClassificationAndPriority,
} from "../services/ai.service.js";
import { aiChatSchema, aiReviewDecisionSchema, aiTargetIdSchema } from "../validators/ai.validator.js";

const staffRoles: AppRoleCode[] = [AppRoleCode.GOVERNMENT_REVIEWER, AppRoleCode.PLATFORM_ADMIN];

export async function getInsights(request: Request, response: Response): Promise<void> {
  const { id } = aiTargetIdSchema.parse(request.params);
  const data = await getChallengeAiInsights(id, request.auth!.userId, request.auth!.roles);
  response.status(200).json({ data });
}

export async function analyzeChallenge(request: Request, response: Response): Promise<void> {
  const { id } = aiTargetIdSchema.parse(request.params);
  const isStaff = request.auth!.roles.some((r) => staffRoles.includes(r));
  if (!isStaff) {
    const challenge = await getPrisma().challenge.findUnique({ where: { id }, select: { creatorId: true } });
    if (!challenge) throw new AiNotFoundError("Challenge not found.");
    if (challenge.creatorId !== request.auth!.userId) throw new AiForbiddenError();
  }
  const data = await runChallengeClassificationAndPriority(id);
  response.status(201).json({ data });
}

export async function runDuplicateDetection(request: Request, response: Response): Promise<void> {
  const { id } = aiTargetIdSchema.parse(request.params);
  const data = await detectChallengeDuplicates(id);
  response.status(200).json({ data });
}

export async function runUniversityRecommendation(request: Request, response: Response): Promise<void> {
  const { id } = aiTargetIdSchema.parse(request.params);
  const data = await recommendChallengeUniversities(id);
  response.status(200).json({ data });
}

export async function reviewClassification(request: Request, response: Response): Promise<void> {
  const { id } = aiTargetIdSchema.parse(request.params);
  const { decision } = aiReviewDecisionSchema.parse(request.body);
  const data = await decideClassificationReview(id, request.auth!.userId, decision as AIReviewState);
  response.status(200).json({ data });
}

export async function reviewDuplicate(request: Request, response: Response): Promise<void> {
  const { id } = aiTargetIdSchema.parse(request.params);
  const { decision } = aiReviewDecisionSchema.parse(request.body);
  const data = await decideDuplicateReview(id, request.auth!.userId, decision as AIReviewState);
  response.status(200).json({ data });
}

export async function reviewUniversityMatch(request: Request, response: Response): Promise<void> {
  const { id } = aiTargetIdSchema.parse(request.params);
  const { decision } = aiReviewDecisionSchema.parse(request.body);
  const data = await decideUniversityMatchReview(id, request.auth!.userId, decision as AIReviewState);
  response.status(200).json({ data });
}

export async function chatAssistant(request: Request, response: Response): Promise<void> {
  const input = aiChatSchema.parse(request.body);
  const data = await chatWithPlatformAssistant(input);
  response.status(200).json({ data });
}
