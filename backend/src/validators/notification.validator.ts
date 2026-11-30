import { z } from "zod";

export const notificationIdSchema = z.object({
  id: z.string().uuid(),
}).strict();

export const listNotificationsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(15),
  unreadOnly: z.enum(["true", "false"]).optional(),
  type: z.enum([
    "CHALLENGE_UPDATE",
    "REVIEW_UPDATE",
    "TEAM_INVITATION",
    "PROPOSAL_UPDATE",
    "PROJECT_UPDATE",
    "COLLABORATION_UPDATE",
    "SYSTEM",
  ]).optional(),
}).strict();
