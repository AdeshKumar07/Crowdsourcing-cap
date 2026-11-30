import { z } from "zod";
import { AppRoleCode, UserStatus } from "../generated/prisma/enums.js";

export const adminUserIdSchema = z.string().uuid();

export const updateUserStatusSchema = z
  .object({
    status: z.nativeEnum(UserStatus),
  })
  .strict();

export const updateUserRolesSchema = z
  .object({
    roles: z.array(z.nativeEnum(AppRoleCode)).min(1).max(7),
  })
  .strict();
