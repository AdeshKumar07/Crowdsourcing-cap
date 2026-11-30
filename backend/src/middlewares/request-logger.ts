import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { recordHttpRequest } from "../services/monitoring.service.js";
import { logEvent } from "../utils/logger.js";

export type RequestWithId = Request & { requestId?: string };

export function requestLogger(request: Request, response: Response, next: NextFunction): void {
  const startedAt = Date.now();
  const incomingId = request.header("x-request-id")?.trim();
  const requestId = incomingId && incomingId.length <= 128 ? incomingId : randomUUID();

  (request as RequestWithId).requestId = requestId;
  response.setHeader("X-Request-Id", requestId);

  response.on("finish", () => {
    const durationMs = Date.now() - startedAt;
    const status = response.statusCode;
    const path = request.originalUrl.split("?")[0] || request.path;
    const errorCategory = status >= 500 ? "server_error" : status >= 400 ? "client_error" : null;

    recordHttpRequest({ requestId, method: request.method, path, status, durationMs });

    const isHealthProbe = path.startsWith("/api/health") || path === "/health";
    const level = status >= 500 ? "ERROR" : status >= 400 ? "WARN" : isHealthProbe ? "DEBUG" : "INFO";

    logEvent(level, `${request.method} ${path} ${status}`, {
      requestId,
      method: request.method,
      path,
      status,
      durationMs,
      errorCategory,
    });
  });

  next();
}
