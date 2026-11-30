import type { Request, Response } from "express";
import { getSafeUser, loginUser, registerUser } from "../services/auth.service.js";
import { AccountInactiveError, InvalidCredentialsError, RoleMismatchError } from "../services/auth.errors.js";
import { loginSchema, registerSchema } from "../validators/auth.validator.js";

export async function register(request: Request, response: Response): Promise<void> {
  const result = await registerUser(registerSchema.parse(request.body));
  response.status(201).json({
    user: result.user,
    requiresApproval: result.requiresApproval,
    approvalStatus: result.approvalStatus,
  });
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
