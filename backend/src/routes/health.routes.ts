import { Router } from "express";
import { getAiHealth } from "../controllers/ai-health.controller.js";
import { getDatabaseHealth, getHealth, getReadiness } from "../controllers/health.controller.js";

export const healthRouter = Router();
healthRouter.get("/health", getHealth);
healthRouter.get("/health/ready", getReadiness);
healthRouter.get("/health/database", getDatabaseHealth);
healthRouter.get("/health/ai", getAiHealth);
