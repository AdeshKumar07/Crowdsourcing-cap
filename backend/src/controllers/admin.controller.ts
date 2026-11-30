import type { Request, Response } from "express";
import {
  listAdminUsers,
  updateAdminUserRoles,
  updateAdminUserStatus,
} from "../services/admin.service.js";
import {
  adminUserIdSchema,
  updateUserRolesSchema,
  updateUserStatusSchema,
} from "../validators/admin.validator.js";

export async function getAdminUsersHandler(_request: Request, response: Response): Promise<void> {
  const result = await listAdminUsers();
  response.status(200).json({ data: result });
}

export async function patchAdminUserStatusHandler(request: Request, response: Response): Promise<void> {
  const userId = adminUserIdSchema.parse(request.params.id);
  const { status } = updateUserStatusSchema.parse(request.body);
  const updated = await updateAdminUserStatus(userId, request.auth!.userId, status);
  response.status(200).json({ data: updated });
}

export async function patchAdminUserRolesHandler(request: Request, response: Response): Promise<void> {
  const userId = adminUserIdSchema.parse(request.params.id);
  const { roles } = updateUserRolesSchema.parse(request.body);
  const updated = await updateAdminUserRoles(userId, request.auth!.userId, roles);
  response.status(200).json({ data: updated });
}
