import type { AppRoleCode } from "../generated/prisma/enums.js";

declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        roles: AppRoleCode[];
      };
    }
  }
}

export {};
