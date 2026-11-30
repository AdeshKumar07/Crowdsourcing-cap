import type { ErrorRequestHandler, Request, Response } from "express";
import { ZodError } from "zod";
import { recordErrorEvent } from "../services/monitoring.service.js";
import { logEvent } from "../utils/logger.js";
import type { RequestWithId } from "./request-logger.js";
import { AdminBadRequestError, AdminNotFoundError } from "../services/admin.service.js";
import { AiForbiddenError, AiNotFoundError, AiServiceUnavailableError } from "../services/ai.service.js";
import { AnalyticsForbiddenError } from "../services/analytics.service.js";
import { DuplicateEmailError } from "../services/auth.errors.js";
import { ReviewConflictError, ReviewForbiddenError, ReviewNotFoundError } from "../services/government-review.service.js";
import { NotificationNotFoundError } from "../services/notification.service.js";
import {
  IndustryBadRequestError,
  IndustryConflictError,
  IndustryForbiddenError,
  IndustryNotFoundError,
} from "../services/industry.service.js";
import {
  ProjectBadRequestError,
  ProjectConflictError,
  ProjectForbiddenError,
  ProjectNotFoundError,
} from "../services/project.service.js";
import { StorageNotConfiguredError, StorageRequestError } from "../services/storage.service.js";
import {
  TalentBadRequestError,
  TalentConflictError,
  TalentForbiddenError,
  TalentNotFoundError,
} from "../services/student.service.js";
import {
  UniversityBadRequestError,
  UniversityConflictError,
  UniversityForbiddenError,
  UniversityNotFoundError,
} from "../services/university.service.js";

export function notFound(_request: Request, response: Response): void {
  response.status(404).json({ error: { message: "Not found." } });
}

export const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
  if (error instanceof ZodError) {
    response.status(400).json({
      error: {
        message: "Request validation failed.",
        issues: error.issues.map((issue) => ({ field: issue.path.join("."), code: issue.code })),
      },
    });
    return;
  }
  if (error instanceof DuplicateEmailError) {
    response.status(409).json({ error: { message: "An account with this email already exists." } });
    return;
  }
  if (error instanceof StorageNotConfiguredError) {
    response.status(503).json({ error: { message: error.message } });
    return;
  }
  if (error instanceof StorageRequestError) {
    response.status(502).json({ error: { message: error.message } });
    return;
  }
  if (
    error instanceof ReviewNotFoundError ||
    error instanceof UniversityNotFoundError ||
    error instanceof TalentNotFoundError ||
    error instanceof IndustryNotFoundError ||
    error instanceof ProjectNotFoundError ||
    error instanceof NotificationNotFoundError ||
    error instanceof AdminNotFoundError
  ) {
    response.status(404).json({ error: { message: error.message } });
    return;
  }
  if (
    error instanceof ReviewConflictError ||
    error instanceof UniversityConflictError ||
    error instanceof TalentConflictError ||
    error instanceof IndustryConflictError ||
    error instanceof ProjectConflictError
  ) {
    response.status(409).json({ error: { message: error.message } });
    return;
  }
  if (
    error instanceof ReviewForbiddenError ||
    error instanceof AiForbiddenError ||
    error instanceof UniversityForbiddenError ||
    error instanceof TalentForbiddenError ||
    error instanceof IndustryForbiddenError ||
    error instanceof ProjectForbiddenError ||
    error instanceof AnalyticsForbiddenError
  ) {
    response.status(403).json({ error: { message: error.message } });
    return;
  }
  if (
    error instanceof UniversityBadRequestError ||
    error instanceof TalentBadRequestError ||
    error instanceof IndustryBadRequestError ||
    error instanceof ProjectBadRequestError ||
    error instanceof AdminBadRequestError
  ) {
    response.status(400).json({ error: { message: error.message } });
    return;
  }
  if (error instanceof AiNotFoundError) {
    response.status(404).json({ error: { message: error.message } });
    return;
  }
  if (error instanceof AiServiceUnavailableError) {
    response.status(503).json({ error: { message: error.message } });
    return;
  }
  if (typeof error === "object" && error !== null && "type" in error && error.type === "entity.parse.failed") {
    response.status(400).json({ error: { message: "Invalid JSON request body." } });
    return;
  }
  if (typeof error === "object" && error !== null && "type" in error && error.type === "entity.too.large") {
    response.status(413).json({ error: { message: "Request body is too large." } });
    return;
  }
  const requestId = (_request as RequestWithId).requestId;
  const path = _request.originalUrl.split("?")[0] || _request.path;
  logEvent("ERROR", "Unhandled request error", {
    requestId,
    method: _request.method,
    path,
    status: 500,
    errorCategory: "unhandled_error",
    errorName: error instanceof Error ? error.name : "UnknownError",
  });
  recordErrorEvent({
    ...(requestId ? { requestId } : {}),
    method: _request.method,
    path,
    status: 500,
    category: "unhandled_error",
    message: "An unexpected internal error occurred.",
  });
  response.status(500).json({ error: { message: "An unexpected error occurred.", ...(requestId ? { requestId } : {}) } });
};
