import { z } from "zod";

export const analyticsRangeSchema = z.object({
  range: z.enum(["7d", "30d", "90d", "all"]).default("all"),
}).strict();

export type AnalyticsRange = z.infer<typeof analyticsRangeSchema>["range"];

export function rangeToStartDate(range: AnalyticsRange): Date | undefined {
  if (range === "all") return undefined;
  const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}
