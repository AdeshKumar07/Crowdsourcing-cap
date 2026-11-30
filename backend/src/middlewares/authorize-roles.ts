import type { NextFunction, Request, Response } from "express";
import type { AppRoleCode } from "../generated/prisma/enums.js";

export function authorizeRoles(...allowedRoles: AppRoleCode[]) {
  return (request: Request, response: Response, next: NextFunction): void => {
    if (!request.auth) {
      response.status(401).json({ error: { message: "Authentication required." } });
      return;
    }
    if (!allowedRoles.some((role) => request.auth!.roles.includes(role))) {
      response.status(403).json({ error: { message: "You do not have permission to perform this action." } });
      return;
    }
    next();
  };
}
