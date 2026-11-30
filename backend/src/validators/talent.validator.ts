import { z } from "zod";

export const targetUserIdSchema = z.object({
  id: z.string().uuid(),
}).strict();

export const studentProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(160),
  universityId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
  enrollmentNumber: z.string().trim().max(80).optional(),
  academicYear: z.string().trim().max(40).optional(),
  degreeProgram: z.string().trim().max(140).optional(),
  skills: z.array(z.string().trim().min(1).max(60)).max(25).default([]),
  interests: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  experience: z.string().trim().max(3000).optional(),
  portfolioUrl: z.string().trim().url().max(2048).optional(),
  city: z.string().trim().max(120).optional(),
  region: z.string().trim().max(120).optional(),
  country: z.string().trim().max(100).optional(),
}).strict();

export const updateStudentProfileSchema = studentProfileSchema.partial().refine(
  (v) => Object.keys(v).length > 0,
  "At least one field is required.",
);

export const listStudentsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
  search: z.string().trim().max(160).optional(),
  universityId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
  skill: z.string().trim().max(60).optional(),
  academicYear: z.string().trim().max(40).optional(),
}).strict();

export const studentMembershipRequestSchema = z.object({
  universityId: z.string().uuid(),
  departmentId: z.string().uuid().optional(),
  title: z.string().trim().max(160).optional(),
}).strict();

export const mentorProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(160),
  designation: z.string().trim().max(140).optional(),
  universityId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
  expertiseAreas: z.array(z.string().trim().min(1).max(80)).max(25).default([]),
  researchInterests: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  experience: z.string().trim().max(3000).optional(),
  qualifications: z.string().trim().max(1000).optional(),
  availability: z.enum(["AVAILABLE", "LIMITED", "UNAVAILABLE"]).default("AVAILABLE"),
  websiteUrl: z.string().trim().url().max(2048).optional(),
}).strict();

export const updateMentorProfileSchema = mentorProfileSchema.partial().refine(
  (v) => Object.keys(v).length > 0,
  "At least one field is required.",
);

export const listMentorsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
  search: z.string().trim().max(160).optional(),
  universityId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
  expertise: z.string().trim().max(80).optional(),
}).strict();
