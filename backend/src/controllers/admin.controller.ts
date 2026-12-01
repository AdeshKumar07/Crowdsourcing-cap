import type { Request, Response } from "express";
import {
  createAdminCategory,
  listAdminCategories,
  listAdminUsers,
  updateAdminCategory,
  updateAdminUserRoles,
  updateAdminUserStatus,
} from "../services/admin.service.js";
import {
  adminCategoryIdSchema,
  adminUserIdSchema,
  createCategorySchema,
  updateCategorySchema,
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

export async function getAdminCategoriesHandler(_request: Request, response: Response): Promise<void> {
  const categories = await listAdminCategories();
  response.status(200).json({ data: categories });
}

export async function postAdminCategoryHandler(request: Request, response: Response): Promise<void> {
  const input = createCategorySchema.parse(request.body);
  const created = await createAdminCategory(input);
  response.status(201).json({ data: created });
}

export async function patchAdminCategoryHandler(request: Request, response: Response): Promise<void> {
  const categoryId = adminCategoryIdSchema.parse(request.params.id);
  const input = updateCategorySchema.parse(request.body);
  const updated = await updateAdminCategory(categoryId, input);
  response.status(200).json({ data: updated });
}
