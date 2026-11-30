import { z } from "zod";

const emailSchema = z.string().trim().toLowerCase().email().max(320);
const bcryptPasswordSchema = z.string().refine(
  (password) => Buffer.byteLength(password, "utf8") <= 72,
  "Password must be at most 72 UTF-8 bytes.",
);

export const registerSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    email: emailSchema,
    password: bcryptPasswordSchema.min(12),
  })
  .strict();

export const loginSchema = z
  .object({
    email: emailSchema,
    password: bcryptPasswordSchema.min(1),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
