import { z } from "zod";

export const idParamSchema = z.object({ id: z.string().uuid() });

export function validate<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  return schema.parse(input);
}
