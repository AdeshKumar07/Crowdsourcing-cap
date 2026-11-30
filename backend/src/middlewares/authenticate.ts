import type { NextFunction, Request, Response } from "express";
import { verifyAccessToken } from "../utils/auth.js";
import { loadActiveAuthContext } from "../services/auth.service.js";

function unauthorized(response: Response): void {
  response.status(401).json({ error: { message: "Authentication required." } });
}

export async function authenticate(request: Request, response: Response, next: NextFunction): Promise<void> {
  const header = request.header("authorization");
  const match = header?.match(/^Bearer\s+([^\s]+)$/i);
  if (!match) {
    unauthorized(response);
    return;
  }

  let subject: string;
  try {
    subject = verifyAccessToken(match[1]!).subject;
  } catch {
    unauthorized(response);
    return;
  }

  try {
    const currentUser = await loadActiveAuthContext(subject);
    if (!currentUser) {
      unauthorized(response);
      return;
    }
    request.auth = currentUser;
    next();
  } catch (error) {
    next(error);
  }
}
