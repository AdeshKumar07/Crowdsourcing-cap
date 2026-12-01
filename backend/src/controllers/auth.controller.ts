import type { Request, Response } from "express";
import {
  getSafeUser,
  loginUser,
  registerUser,
  requestPasswordReset,
  resendVerificationOtp,
  resetPasswordWithOtp,
  verifyEmailOtp,
} from "../services/auth.service.js";
import {
  AccountInactiveError,
  EmailNotVerifiedError,
  InvalidCredentialsError,
  InvalidOtpError,
  RoleMismatchError,
} from "../services/auth.errors.js";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendOtpSchema,
  resetPasswordSchema,
  verifyEmailOtpSchema,
} from "../validators/auth.validator.js";

export async function register(request: Request, response: Response): Promise<void> {
  const result = await registerUser(registerSchema.parse(request.body));
  response.status(201).json({
    user: result.user,
    requiresEmailVerification: result.requiresEmailVerification,
    requiresApproval: result.requiresApproval,
    approvalStatus: result.approvalStatus,
  });
}

export async function verifyEmailOtpHandler(request: Request, response: Response): Promise<void> {
  try {
    const result = await verifyEmailOtp(verifyEmailOtpSchema.parse(request.body));
    response.status(200).json(result);
  } catch (error) {
    if (error instanceof InvalidOtpError) {
      response.status(400).json({ error: { message: error.message } });
      return;
    }
    throw error;
  }
}

export async function resendOtpHandler(request: Request, response: Response): Promise<void> {
  await resendVerificationOtp(resendOtpSchema.parse(request.body));
  response.status(200).json({
    message: "If an unverified account exists for this email, a new verification OTP has been sent.",
  });
}

export async function forgotPasswordHandler(request: Request, response: Response): Promise<void> {
  await requestPasswordReset(forgotPasswordSchema.parse(request.body));
  response.status(200).json({
    message: "If an active account exists for this email, a unique password reset code has been sent.",
  });
}

export async function resetPasswordHandler(request: Request, response: Response): Promise<void> {
  try {
    await resetPasswordWithOtp(resetPasswordSchema.parse(request.body));
    response.status(200).json({ message: "Password updated successfully. You can now sign in." });
  } catch (error) {
    if (error instanceof InvalidOtpError) {
      response.status(400).json({ error: { message: error.message } });
      return;
    }
    throw error;
  }
}

export async function login(request: Request, response: Response): Promise<void> {
  try {
    const result = await loginUser(loginSchema.parse(request.body));
    response.status(200).json(result);
  } catch (error) {
    if (error instanceof InvalidCredentialsError) {
      response.status(401).json({ error: { message: "Invalid email or password." } });
      return;
    }
    if (error instanceof EmailNotVerifiedError) {
      response.status(403).json({ error: { message: error.message, code: "EMAIL_NOT_VERIFIED" } });
      return;
    }
    if (error instanceof RoleMismatchError || error instanceof AccountInactiveError) {
      response.status(403).json({ error: { message: error.message } });
      return;
    }
    throw error;
  }
}

export async function me(request: Request, response: Response): Promise<void> {
  const user = await getSafeUser(request.auth!.userId);
  if (!user) {
    response.status(401).json({ error: { message: "Authentication required." } });
    return;
  }
  response.status(200).json({ user });
}

export function verify(request: Request, response: Response): void {
  response.status(200).json({ authenticated: true, userId: request.auth!.userId, roles: request.auth!.roles });
}

export function adminCheck(_request: Request, response: Response): void {
  response.status(200).json({ authorized: true });
}
