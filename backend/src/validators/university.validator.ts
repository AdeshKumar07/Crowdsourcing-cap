import { z } from "zod";

export const universityIdSchema = z.object({
  id: z.string().uuid(),
}).strict();

export const departmentParamsSchema = z.object({
  id: z.string().uuid(),
  departmentId: z.string().uuid(),
}).strict();

export const expertiseParamsSchema = z.object({
  id: z.string().uuid(),
  expertiseId: z.string().uuid(),
}).strict();

export const membershipParamsSchema = z.object({
  id: z.string().uuid(),
  membershipId: z.string().uuid(),
}).strict();

export const createUniversitySchema = z.object({
  name: z.string().trim().min(3).max(240),
  slug: z.string().trim().min(2).max(180).regex(/^[a-z0-9-]+$/).optional(),
  acronym: z.string().trim().max(32).optional(),
  description: z.string().trim().max(5000).optional(),
  websiteUrl: z.string().trim().url().max(2048).optional(),
  country: z.string().trim().min(2).max(100),
  region: z.string().trim().max(120).optional(),
  isActive: z.boolean().default(true),
  adminEmail: z.string().trim().toLowerCase().email().optional(),
}).strict();

export const updateUniversitySchema = z.object({
  name: z.string().trim().min(3).max(240).optional(),
  acronym: z.string().trim().max(32).nullable().optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  websiteUrl: z.string().trim().url().max(2048).nullable().optional(),
  country: z.string().trim().min(2).max(100).optional(),
  region: z.string().trim().max(120).nullable().optional(),
  isActive: z.boolean().optional(),
}).strict().refine((v) => Object.keys(v).length > 0, "At least one field is required.");

export const listUniversitiesSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
  search: z.string().trim().max(160).optional(),
  location: z.string().trim().max(120).optional(),
  department: z.string().trim().max(120).optional(),
  expertise: z.string().trim().max(120).optional(),
  isActive: z.enum(["true", "false", "all"]).default("true"),
  sort: z.enum(["name_asc", "name_desc", "newest"]).default("name_asc"),
}).strict();

export const upsertCatalogItemSchema = z.object({
  name: z.string().trim().min(2).max(180),
  description: z.string().trim().max(2000).optional(),
}).strict();

export const updateCatalogItemSchema = z.object({
  name: z.string().trim().min(2).max(180).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
}).strict().refine((v) => Object.keys(v).length > 0, "At least one field is required.");

export const createMembershipSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(["STUDENT", "FACULTY", "ADMINISTRATOR", "STAFF", "RESEARCHER"]),
  departmentId: z.string().uuid().optional(),
  title: z.string().trim().max(160).optional(),
  isPrimary: z.boolean().default(false),
}).strict();

export const updateMembershipSchema = z.object({
  role: z.enum(["STUDENT", "FACULTY", "ADMINISTRATOR", "STAFF", "RESEARCHER"]).optional(),
  departmentId: z.string().uuid().nullable().optional(),
  title: z.string().trim().max(160).nullable().optional(),
  isPrimary: z.boolean().optional(),
  active: z.boolean().optional(),
}).strict().refine((v) => Object.keys(v).length > 0, "At least one field is required.");

export type CreateUniversityInput = z.infer<typeof createUniversitySchema>;
export type UpdateUniversityInput = z.infer<typeof updateUniversitySchema>;
export type ListUniversitiesInput = z.infer<typeof listUniversitiesSchema>;
export type UpsertCatalogItemInput = z.infer<typeof upsertCatalogItemSchema>;
export type UpdateCatalogItemInput = z.infer<typeof updateCatalogItemSchema>;
export type CreateMembershipInput = z.infer<typeof createMembershipSchema>;
export type UpdateMembershipInput = z.infer<typeof updateMembershipSchema>;
