import { Router } from "express";
import { AppRoleCode } from "../generated/prisma/enums.js";
import {
  create,
  deleteMembership,
  getDepartments,
  getExpertise,
  getMemberships,
  getOne,
  list,
  patchDepartment,
  patchExpertise,
  patchMembership,
  postDepartment,
  postExpertise,
  postMembership,
  removeDepartment,
  removeExpertise,
  update,
} from "../controllers/university.controller.js";
import { authenticate } from "../middlewares/authenticate.js";
import { authorizeRoles } from "../middlewares/authorize-roles.js";

export const universityRouter = Router();

const manageRoles = [AppRoleCode.PLATFORM_ADMIN, AppRoleCode.UNIVERSITY_ADMIN] as const;

universityRouter.use(authenticate);

universityRouter.post("/", authorizeRoles(AppRoleCode.PLATFORM_ADMIN), create);
universityRouter.get("/", list);
universityRouter.get("/:id", getOne);
universityRouter.patch("/:id", authorizeRoles(...manageRoles), update);

universityRouter.get("/:id/departments", getDepartments);
universityRouter.post("/:id/departments", authorizeRoles(...manageRoles), postDepartment);
universityRouter.patch("/:id/departments/:departmentId", authorizeRoles(...manageRoles), patchDepartment);
universityRouter.delete("/:id/departments/:departmentId", authorizeRoles(...manageRoles), removeDepartment);

universityRouter.get("/:id/expertise", getExpertise);
universityRouter.post("/:id/expertise", authorizeRoles(...manageRoles), postExpertise);
universityRouter.patch("/:id/expertise/:expertiseId", authorizeRoles(...manageRoles), patchExpertise);
universityRouter.delete("/:id/expertise/:expertiseId", authorizeRoles(...manageRoles), removeExpertise);

universityRouter.get("/:id/memberships", getMemberships);
universityRouter.post("/:id/memberships", authorizeRoles(...manageRoles), postMembership);
universityRouter.patch("/:id/memberships/:membershipId", authorizeRoles(...manageRoles), patchMembership);
universityRouter.delete("/:id/memberships/:membershipId", authorizeRoles(...manageRoles), deleteMembership);
