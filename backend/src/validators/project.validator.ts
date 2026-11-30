import { z } from "zod";

export const projectIdSchema = z.object({
  id: z.string().uuid(),
}).strict();

export const milestoneParamsSchema = z.object({
  id: z.string().uuid(),
  milestoneId: z.string().uuid(),
}).strict();

export const deliverableParamsSchema = z.object({
  id: z.string().uuid(),
  deliverableId: z.string().uuid(),
}).strict();

export const proposalIdSchema = z.object({
  proposalId: z.string().uuid(),
}).strict();

export const createProposalSchema = z.object({
  challengeId: z.string().uuid(),
  teamId: z.string().uuid(),
  title: z.string().trim().min(5).max(240),
  summary: z.string().trim().min(10).max(1000),
  description: z.string().trim().min(20).max(20000),
  requestedBudget: z.coerce.number().min(0).max(999999999999.99).optional(),
  currency: z.string().trim().length(3).toUpperCase().optional(),
}).strict();

export const createProjectSchema = z.object({
  proposalId: z.string().uuid(),
  title: z.string().trim().min(5).max(240).optional(),
  description: z.string().trim().max(20000).optional(),
  startsAt: z.string().datetime().optional(),
  targetDate: z.string().datetime().optional(),
}).strict();

export const listProjectsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
  search: z.string().trim().max(160).optional(),
  challengeId: z.string().uuid().optional(),
  universityId: z.string().uuid().optional(),
  teamId: z.string().uuid().optional(),
  status: z.enum(["PLANNED", "ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED"]).optional(),
  sort: z.enum(["newest", "oldest"]).default("newest"),
}).strict();

export const updateProjectSchema = z.object({
  title: z.string().trim().min(5).max(240).optional(),
  description: z.string().trim().max(20000).nullable().optional(),
  status: z.enum(["PLANNED", "ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED"]).optional(),
  startsAt: z.string().datetime().nullable().optional(),
  targetDate: z.string().datetime().nullable().optional(),
}).strict().refine((v) => Object.keys(v).length > 0, "At least one field is required.");

export const createMilestoneSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(4000).optional(),
  startsAt: z.string().datetime().optional(),
  dueAt: z.string().datetime().optional(),
}).strict();

export const updateMilestoneSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  description: z.string().trim().max(4000).nullable().optional(),
  startsAt: z.string().datetime().nullable().optional(),
  dueAt: z.string().datetime().nullable().optional(),
  status: z.enum(["NOT_STARTED", "IN_PROGRESS", "BLOCKED", "COMPLETED", "CANCELLED"]).optional(),
}).strict().refine((v) => Object.keys(v).length > 0, "At least one field is required.");

export const createDeliverableSchema = z.object({
  title: z.string().trim().min(3).max(220),
  description: z.string().trim().max(4000).optional(),
  milestoneId: z.string().uuid().optional(),
  fileName: z.string().trim().min(1).max(255),
  mediaType: z.string().trim().min(1).max(160),
  sizeBytes: z.coerce.number().int().min(1).max(10 * 1024 * 1024),
  storagePath: z.string().trim().min(1).max(1024).optional(),
}).strict();

export const updateDeliverableSchema = z.object({
  title: z.string().trim().min(3).max(220).optional(),
  description: z.string().trim().max(4000).nullable().optional(),
  status: z.enum(["DRAFT", "SUBMITTED", "ACCEPTED", "NEEDS_REVISION", "REJECTED"]).optional(),
}).strict().refine((v) => Object.keys(v).length > 0, "At least one field is required.");

export const createApprovalSchema = z.object({
  decision: z.enum(["PENDING", "APPROVED", "REJECTED", "NEEDS_REVISION"]),
  comments: z.string().trim().max(4000).optional(),
}).strict();

export const createTestResultSchema = z.object({
  milestoneId: z.string().uuid().optional(),
  title: z.string().trim().min(3).max(200),
  methodology: z.string().trim().max(1000).optional(),
  environment: z.string().trim().max(500).optional(),
  expectedResult: z.string().trim().max(2000).optional(),
  actualResult: z.string().trim().max(2000).optional(),
  outcome: z.enum(["NOT_RUN", "PASSED", "FAILED", "BLOCKED"]),
  summary: z.string().trim().min(5).max(4000),
}).strict();

export const upsertImplementationSchema = z.object({
  implementingAgency: z.string().trim().max(240).optional(),
  status: z.enum(["PLANNED", "APPROVED", "IN_PROGRESS", "PAUSED", "IMPLEMENTED", "CANCELLED"]).optional(),
  plannedStartAt: z.string().datetime().nullable().optional(),
  targetDate: z.string().datetime().nullable().optional(),
  notes: z.string().trim().max(5000).nullable().optional(),
}).strict();
