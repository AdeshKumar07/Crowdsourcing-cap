import { z } from "zod";

export const PUBLIC_REGISTER_ROLES = [
  "CITIZEN",
  "STUDENT",
  "FACULTY_MENTOR",
  "UNIVERSITY_ADMIN",
  "GOVERNMENT_REVIEWER",
  "INDUSTRY_PARTNER",
] as const;

export const LOGIN_ROLES = [
  ...PUBLIC_REGISTER_ROLES,
  "PLATFORM_ADMIN",
] as const;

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
    role: z.enum(PUBLIC_REGISTER_ROLES),
  })
  .strict();

export const loginSchema = z
  .object({
    email: emailSchema,
    password: bcryptPasswordSchema.min(1),
    role: z.enum(LOGIN_ROLES).optional(),
  })
  .strict();

export const verifyEmailOtpSchema = z
  .object({
    email: emailSchema,
    otp: z.string().trim().regex(/^\d{6}$/, "OTP must be a 6-digit code."),
  })
  .strict();

export const resendOtpSchema = z
  .object({
    email: emailSchema,
  })
  .strict();

export const forgotPasswordSchema = z
  .object({
    email: emailSchema,
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    email: emailSchema,
    otp: z.string().trim().regex(/^\d{6}$/, "Reset code must be a 6-digit code."),
    newPassword: bcryptPasswordSchema.min(12),
  })
  .strict();

export type PublicRegisterRole = (typeof PUBLIC_REGISTER_ROLES)[number];
export type LoginRole = (typeof LOGIN_ROLES)[number];
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type VerifyEmailOtpInput = z.infer<typeof verifyEmailOtpSchema>;
export type ResendOtpInput = z.infer<typeof resendOtpSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
