import type { Request, Response } from "express";
import { storageConfigured } from "../config/env.js";
import { isAiServiceAvailable } from "../services/ai-health.service.js";
import { isDatabaseAvailable } from "../services/health.service.js";
import { recordAiProbe, recordDatabaseProbe } from "../services/monitoring.service.js";
import { logEvent } from "../utils/logger.js";

export function getHealth(_request: Request, response: Response): void {
  response.status(200).json({ status: "ok", service: "societal-challenge-platform-api" });
}

export async function getDatabaseHealth(_request: Request, response: Response): Promise<void> {
  const startedAt = Date.now();
  try {
    const available = await isDatabaseAvailable();
    recordDatabaseProbe(available, Date.now() - startedAt);
    if (!available) {
      response.status(503).json({ status: "unavailable", service: "societal-challenge-platform-api" });
      return;
    }
    response.status(200).json({ status: "ok", service: "societal-challenge-platform-api", database: "ok" });
  } catch {
    recordDatabaseProbe(false, Date.now() - startedAt);
    logEvent("WARN", "Database health check failed.", { errorCategory: "database_health" });
    response.status(503).json({ status: "unavailable", service: "societal-challenge-platform-api" });
  }
}

export async function getReadiness(_request: Request, response: Response): Promise<void> {
  const dbStart = Date.now();
  let databaseOk = false;
  try {
    databaseOk = await isDatabaseAvailable();
  } catch {
    databaseOk = false;
  }
  recordDatabaseProbe(databaseOk, Date.now() - dbStart);

  const aiOk = await isAiServiceAvailable();
  recordAiProbe(aiOk);

  const payload = {
    status: databaseOk ? "ready" : "not_ready",
    service: "societal-challenge-platform-api",
    dependencies: {
      database: databaseOk ? "ok" : "unavailable",
      aiService: aiOk ? "ok" : "unavailable",
      storage: storageConfigured ? "configured" : "unconfigured",
    },
  };

  response.status(databaseOk ? 200 : 503).json(payload);
}
