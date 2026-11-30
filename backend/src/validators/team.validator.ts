import { z } from "zod";

export const teamIdSchema = z.object({
  id: z.string().uuid(),
}).strict();

export const teamMemberParamsSchema = z.object({
  id: z.string().uuid(),
  memberId: z.string().uuid(),
}).strict();

export const teamMentorParamsSchema = z.object({
  id: z.string().uuid(),
  mentorId: z.string().uuid(),
}).strict();

export const listTeamsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
  search: z.string().trim().max(160).optional(),
  universityId: z.string().uuid().optional(),
  challengeId: z.string().uuid().optional(),
  status: z.enum(["FORMING", "ACTIVE", "INACTIVE", "DISBANDED"]).optional(),
}).strict();

export const createTeamSchema = z.object({
  name: z.string().trim().min(3).max(180),
  universityId: z.string().uuid(),
  challengeId: z.string().uuid().optional(),
  description: z.string().trim().max(3000).optional(),
}).strict();

export const inviteMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
}).strict();

export const mentorRequestSchema = z.object({
  mentorId: z.string().uuid(),
  message: z.string().trim().max(1000).optional(),
}).strict();
