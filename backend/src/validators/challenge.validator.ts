import { z } from "zod";

const locationSchema = z.object({
  address: z.string().trim().max(240).optional(),
  city: z.string().trim().max(120).optional(),
  region: z.string().trim().max(120).optional(),
  country: z.string().trim().min(1).max(100),
  postalCode: z.string().trim().max(32).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
}).strict().refine((location) => (location.latitude === undefined) === (location.longitude === undefined), {
  message: "Latitude and longitude must be provided together.",
  path: ["latitude"],
});

const writableFields = {
  title: z.string().trim().min(8).max(240),
  description: z.string().trim().min(30).max(20000),
  categoryId: z.string().uuid(),
  location: locationSchema.optional(),
  tags: z.array(z.string().trim().min(1).max(80)).max(12).default([]),
};

export const createChallengeSchema = z.object(writableFields).strict();
export const updateChallengeSchema = z.object({
  title: writableFields.title.optional(),
  description: writableFields.description.optional(),
  categoryId: writableFields.categoryId.optional(),
  location: locationSchema.optional(),
  tags: writableFields.tags.optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "At least one field is required.");

export const listChallengesSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
  search: z.string().trim().max(160).optional(),
  categoryId: z.string().uuid().optional(),
  status: z.enum(["DRAFT", "SUBMITTED", "UNDER_REVIEW", "NEEDS_INFORMATION", "APPROVED", "REJECTED", "IN_PROGRESS", "COMPLETED", "ARCHIVED"]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
  location: z.string().trim().max(120).optional(),
  mine: z.enum(["true", "false"]).optional(),
  sort: z.enum(["newest", "oldest"]).default("newest"),
}).strict();

export const challengeIdSchema = z.object({ id: z.string().uuid() }).strict();
