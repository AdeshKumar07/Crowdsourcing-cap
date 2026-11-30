import { Router } from "express";
import {
  getMonitoringMetricsHandler,
  getMonitoringOverviewHandler,
} from "../controllers/monitoring.controller.js";
import { authenticate } from "../middlewares/authenticate.js";
import { authorizeRoles } from "../middlewares/authorize-roles.js";

export const monitoringRouter = Router();

monitoringRouter.use(authenticate, authorizeRoles("PLATFORM_ADMIN"));
monitoringRouter.get("/overview", getMonitoringOverviewHandler);
monitoringRouter.get("/metrics", getMonitoringMetricsHandler);
