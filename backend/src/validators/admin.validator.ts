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

export const adminCategoryIdSchema = z.string().uuid();

export const createCategorySchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(500).optional(),
  })
  .strict();

export const updateCategorySchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .strict();
