import { z } from "zod";

export const governmentChallengeIdSchema = z.object({
  id: z.string().uuid(),
}).strict();

export const listGovernmentChallengesSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
  search: z.string().trim().max(160).optional(),
  categoryId: z.string().uuid().optional(),
  status: z.enum([
    "DRAFT",
    "SUBMITTED",
    "UNDER_REVIEW",
    "NEEDS_INFORMATION",
    "APPROVED",
    "REJECTED",
    "IN_PROGRESS",
    "COMPLETED",
    "ARCHIVED",
  ]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
  reviewDecision: z.enum(["PENDING", "APPROVED", "REJECTED", "NEEDS_INFORMATION"]).optional(),
  sort: z.enum(["newest", "oldest"]).default("newest"),
}).strict();

export const approveChallengeSchema = z.object({
  summary: z.string().trim().max(4000).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
}).strict();

export const rejectChallengeSchema = z.object({
  reason: z.string().trim().min(10).max(4000),
}).strict();

export const requestChangesSchema = z.object({
  message: z.string().trim().min(10).max(4000),
}).strict();

export const createReviewCommentSchema = z.object({
  body: z.string().trim().min(1).max(4000),
  isInternal: z.boolean().default(false),
}).strict();

export type ListGovernmentChallengesInput = z.infer<typeof listGovernmentChallengesSchema>;
export type ApproveChallengeInput = z.infer<typeof approveChallengeSchema>;
export type RejectChallengeInput = z.infer<typeof rejectChallengeSchema>;
export type RequestChangesInput = z.infer<typeof requestChangesSchema>;
export type CreateReviewCommentInput = z.infer<typeof createReviewCommentSchema>;
