import { rateLimit } from "express-rate-limit";
import { Router } from "express";
import { AppRoleCode } from "../generated/prisma/enums.js";
import {
  analyzeChallenge,
  chatAssistant,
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

const chatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: { message: "Too many assistant messages. Try again shortly." } },
});

aiRouter.post("/chat", chatLimiter, chatAssistant);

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
