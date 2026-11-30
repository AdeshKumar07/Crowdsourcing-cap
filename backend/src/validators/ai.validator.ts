import { z } from "zod";

export const aiTargetIdSchema = z.object({
  id: z.string().uuid(),
}).strict();

export const aiReviewDecisionSchema = z.object({
  decision: z.enum(["ACCEPTED", "REJECTED", "DISMISSED"]),
}).strict();

export type AiReviewDecisionInput = z.infer<typeof aiReviewDecisionSchema>;

export const aiChatSchema = z.object({
  message: z.string().trim().min(1).max(1000),
  currentPath: z.string().trim().max(120).optional(),
  userRole: z.string().trim().max(60).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(1500),
      }),
    )
    .max(8)
    .optional(),
}).strict();

export type AiChatInput = z.infer<typeof aiChatSchema>;
