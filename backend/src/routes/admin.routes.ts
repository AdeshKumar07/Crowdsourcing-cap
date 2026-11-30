import { Router } from "express";
import {
  getAdminUsersHandler,
  patchAdminUserRolesHandler,
  patchAdminUserStatusHandler,
} from "../controllers/admin.controller.js";
import { authenticate } from "../middlewares/authenticate.js";
import { authorizeRoles } from "../middlewares/authorize-roles.js";

export const adminRouter = Router();

adminRouter.use(authenticate, authorizeRoles("PLATFORM_ADMIN"));
adminRouter.get("/users", getAdminUsersHandler);
adminRouter.patch("/users/:id/status", patchAdminUserStatusHandler);
adminRouter.patch("/users/:id/roles", patchAdminUserRolesHandler);
