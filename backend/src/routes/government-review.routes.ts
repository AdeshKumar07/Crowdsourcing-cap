import { Router } from "express";
import { AppRoleCode } from "../generated/prisma/enums.js";
import {
  approve,
  getComments,
  getDetail,
  listQueue,
  postComment,
  reject,
  requestChanges,
  startReview,
} from "../controllers/government-review.controller.js";
import { authenticate } from "../middlewares/authenticate.js";
import { authorizeRoles } from "../middlewares/authorize-roles.js";

export const governmentReviewRouter = Router();

governmentReviewRouter.use(authenticate);
governmentReviewRouter.use(authorizeRoles(AppRoleCode.GOVERNMENT_REVIEWER, AppRoleCode.PLATFORM_ADMIN));

governmentReviewRouter.get("/challenges", listQueue);
governmentReviewRouter.get("/challenges/:id", getDetail);
governmentReviewRouter.post("/challenges/:id/start-review", startReview);
governmentReviewRouter.post("/challenges/:id/approve", approve);
governmentReviewRouter.post("/challenges/:id/reject", reject);
governmentReviewRouter.post("/challenges/:id/request-changes", requestChanges);
governmentReviewRouter.post("/challenges/:id/comments", postComment);
governmentReviewRouter.get("/challenges/:id/comments", getComments);
