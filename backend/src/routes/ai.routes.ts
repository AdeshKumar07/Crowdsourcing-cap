import { Router } from "express";
import { AppRoleCode } from "../generated/prisma/enums.js";
import {
  analyzeChallenge,
  getInsights,
  reviewClassification,
  reviewDuplicate,
  reviewUniversityMatch,
  runDuplicateDetection,
  runUniversityRecommendation,
} from "../controllers/ai.controller.js";
import { authenticate } from "../middlewares/authenticate.js";
import { authorizeRoles } from "../middlewares/authorize-roles.js";

export const aiRouter = Router();

aiRouter.use(authenticate);

aiRouter.get("/challenges/:id", getInsights);
aiRouter.post("/challenges/:id/analyze", analyzeChallenge);
aiRouter.post(
  "/challenges/:id/detect-duplicates",
  authorizeRoles(AppRoleCode.GOVERNMENT_REVIEWER, AppRoleCode.PLATFORM_ADMIN),
  runDuplicateDetection,
);
aiRouter.post(
  "/challenges/:id/recommend-universities",
  authorizeRoles(AppRoleCode.GOVERNMENT_REVIEWER, AppRoleCode.PLATFORM_ADMIN),
  runUniversityRecommendation,
);
aiRouter.post(
  "/classifications/:id/decision",
  authorizeRoles(AppRoleCode.GOVERNMENT_REVIEWER, AppRoleCode.PLATFORM_ADMIN),
  reviewClassification,
);
aiRouter.post(
  "/duplicates/:id/decision",
  authorizeRoles(AppRoleCode.GOVERNMENT_REVIEWER, AppRoleCode.PLATFORM_ADMIN),
  reviewDuplicate,
);
aiRouter.post(
  "/university-matches/:id/decision",
  authorizeRoles(AppRoleCode.GOVERNMENT_REVIEWER, AppRoleCode.PLATFORM_ADMIN),
  reviewUniversityMatch,
);
