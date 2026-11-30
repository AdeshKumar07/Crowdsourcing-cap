import type { Request, Response } from "express";
import {
  formatPrometheusMetrics,
  getMetricsSnapshot,
  getMonitoringOverview,
} from "../services/monitoring.service.js";

export async function getMonitoringOverviewHandler(_request: Request, response: Response): Promise<void> {
  const overview = await getMonitoringOverview();
  response.status(200).json({ data: overview });
}

export function getMonitoringMetricsHandler(request: Request, response: Response): void {
  if (request.query.format === "prometheus" || request.accepts(["json", "text/plain"]) === "text/plain") {
    response.status(200).type("text/plain; version=0.0.4").send(formatPrometheusMetrics());
    return;
  }
  response.status(200).json({ data: getMetricsSnapshot() });
}
