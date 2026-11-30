import { Router } from "express";
import { AppRoleCode } from "../generated/prisma/enums.js";
import {
  approveCollaboration,
  getCollaboration,
  getCollaborations,
  getOpportunities,
  getPartner,
  getPartners,
  getSupports,
  patchPartner,
  patchSupport,
  postCollaboration,
  postPartner,
  postSupport,
  rejectCollaboration,
  requestCollaborationChanges,
} from "../controllers/industry.controller.js";
import { authenticate } from "../middlewares/authenticate.js";
import { authorizeRoles } from "../middlewares/authorize-roles.js";

export const industryRouter = Router();

industryRouter.use(authenticate);

industryRouter.get("/opportunities", getOpportunities);

industryRouter.post("/partners", authorizeRoles(AppRoleCode.INDUSTRY_PARTNER, AppRoleCode.PLATFORM_ADMIN), postPartner);
industryRouter.get("/partners", getPartners);
industryRouter.get("/partners/:id", getPartner);
industryRouter.patch("/partners/:id", authorizeRoles(AppRoleCode.INDUSTRY_PARTNER, AppRoleCode.PLATFORM_ADMIN), patchPartner);

industryRouter.post("/collaborations", authorizeRoles(AppRoleCode.INDUSTRY_PARTNER), postCollaboration);
industryRouter.get("/collaborations", getCollaborations);
industryRouter.get("/collaborations/:id", getCollaboration);
industryRouter.post(
  "/collaborations/:id/approve",
  authorizeRoles(AppRoleCode.UNIVERSITY_ADMIN, AppRoleCode.PLATFORM_ADMIN),
  approveCollaboration,
);
industryRouter.post(
  "/collaborations/:id/reject",
  authorizeRoles(AppRoleCode.UNIVERSITY_ADMIN, AppRoleCode.PLATFORM_ADMIN),
  rejectCollaboration,
);
industryRouter.post(
  "/collaborations/:id/request-changes",
  authorizeRoles(AppRoleCode.UNIVERSITY_ADMIN, AppRoleCode.PLATFORM_ADMIN),
  requestCollaborationChanges,
);

industryRouter.post("/supports", authorizeRoles(AppRoleCode.INDUSTRY_PARTNER), postSupport);
industryRouter.get("/supports", getSupports);
industryRouter.patch("/supports/:id", authorizeRoles(AppRoleCode.INDUSTRY_PARTNER, AppRoleCode.PLATFORM_ADMIN), patchSupport);
