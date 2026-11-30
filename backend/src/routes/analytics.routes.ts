import { Router } from "express";
import {
  challenges,
  government,
  impact,
  industry,
  overview,
  projects,
  universities,
} from "../controllers/analytics.controller.js";
import { authenticate } from "../middlewares/authenticate.js";

export const analyticsRouter = Router();

analyticsRouter.use(authenticate);

analyticsRouter.get("/overview", overview);
analyticsRouter.get("/challenges", challenges);
analyticsRouter.get("/government", government);
analyticsRouter.get("/universities", universities);
analyticsRouter.get("/projects", projects);
analyticsRouter.get("/industry", industry);
analyticsRouter.get("/impact", impact);
