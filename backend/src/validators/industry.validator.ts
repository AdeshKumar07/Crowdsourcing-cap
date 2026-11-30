import { z } from "zod";

export const industryIdSchema = z.object({
  id: z.string().uuid(),
}).strict();

export const supportTypeEnum = z.enum([
  "MENTORING",
  "FUNDING",
  "EQUIPMENT",
  "DATA",
  "TECHNICAL_ASSISTANCE",
  "OTHER",
]);

export const createPartnerSchema = z.object({
  organizationName: z.string().trim().min(2).max(240),
  organizationType: z.string().trim().max(100).optional(),
  industry: z.string().trim().max(140).optional(),
  description: z.string().trim().max(4000).optional(),
  websiteUrl: z.string().trim().url().max(2048).optional(),
  contactInfo: z.string().trim().max(400).optional(),
  location: z.string().trim().max(200).optional(),
  expertise: z.array(z.string().trim().min(1).max(80)).max(25).default([]),
  ownerUserId: z.string().uuid().optional(),
}).strict();

export const updatePartnerSchema = createPartnerSchema
  .omit({ ownerUserId: true })
  .extend({
    verified: z.boolean().optional(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "At least one field is required.");

export const listPartnersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
  search: z.string().trim().max(160).optional(),
  organizationType: z.string().trim().max(100).optional(),
  industry: z.string().trim().max(140).optional(),
  location: z.string().trim().max(120).optional(),
  expertise: z.string().trim().max(80).optional(),
  verified: z.enum(["true", "false", "all"]).default("all"),
}).strict();

export const createCollaborationSchema = z.object({
  challengeId: z.string().uuid(),
  supportType: supportTypeEnum,
  details: z.string().trim().min(15).max(8000),
}).strict();

export const listCollaborationsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
  partnerId: z.string().uuid().optional(),
  challengeId: z.string().uuid().optional(),
  supportType: supportTypeEnum.optional(),
  status: z.enum(["REQUESTED", "UNDER_REVIEW", "ACCEPTED", "DECLINED", "WITHDRAWN", "COMPLETED"]).optional(),
}).strict();

export const collaborationDecisionSchema = z.object({
  note: z.string().trim().max(2000).optional(),
}).strict();

export const collaborationChangesSchema = z.object({
  message: z.string().trim().min(10).max(2000),
}).strict();

export const createSupportSchema = z.object({
  projectId: z.string().uuid(),
  supportType: supportTypeEnum,
  description: z.string().trim().max(4000).optional(),
  amount: z.coerce.number().min(0).max(999999999999.99).optional(),
  currency: z.string().trim().length(3).toUpperCase().optional(),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
}).strict();

export const updateSupportSchema = createSupportSchema
  .omit({ projectId: true })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "At least one field is required.");

export const listSupportsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
  partnerId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  supportType: supportTypeEnum.optional(),
}).strict();
