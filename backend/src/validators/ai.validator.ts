import { z } from "zod";

export const aiTargetIdSchema = z.object({
  id: z.string().uuid(),
}).strict();

export const aiReviewDecisionSchema = z.object({
  decision: z.enum(["ACCEPTED", "REJECTED", "DISMISSED"]),
}).strict();

export type AiReviewDecisionInput = z.infer<typeof aiReviewDecisionSchema>;
