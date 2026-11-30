import type { Request, Response } from "express";
import { isAiServiceAvailable } from "../services/ai-health.service.js";
import { recordAiProbe } from "../services/monitoring.service.js";

export async function getAiHealth(_request: Request, response: Response): Promise<void> {
  const available = await isAiServiceAvailable();
  recordAiProbe(available);
  if (!available) {
    response.status(503).json({ status: "unavailable", service: "societal-challenge-platform-api", aiService: "unavailable" });
    return;
  }
  response.status(200).json({ status: "ok", service: "societal-challenge-platform-api", aiService: "ok" });
}
