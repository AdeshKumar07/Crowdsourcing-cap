import { env } from "../config/env.js";

export type LogLevel = "DEBUG" | "INFO" | "WARN" | "ERROR";

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  DEBUG: 10,
  INFO: 20,
  WARN: 30,
  ERROR: 40,
};

const SENSITIVE_KEY_PATTERN = /password|secret|token|authorization|cookie|api[-_]?key|service[-_]?role|private[-_]?key/i;

function configuredLogLevel(): LogLevel {
  const raw = (process.env.LOG_LEVEL ?? "INFO").trim().toUpperCase();
  if (raw === "DEBUG" || raw === "INFO" || raw === "WARN" || raw === "ERROR") {
    return raw;
  }
  return env.NODE_ENV === "development" ? "DEBUG" : "INFO";
}

export function shouldLog(level: LogLevel): boolean {
  return LEVEL_PRIORITY[level] >= LEVEL_PRIORITY[configuredLogLevel()];
}

export function redactSensitive(value: unknown, depth = 0): unknown {
  if (depth > 5 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitive(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = "[REDACTED]";
      } else {
        out[key] = redactSensitive(entry, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export function logEvent(level: LogLevel, message: string, meta: Record<string, unknown> = {}): void {
  if (!shouldLog(level)) return;

  const entry = {
    timestamp: new Date().toISOString(),
    level,
    service: "societal-challenge-platform-backend",
    message,
    ...(redactSensitive(meta) as Record<string, unknown>),
  };

  const line = JSON.stringify(entry);
  if (level === "ERROR") {
    console.error(line);
  } else if (level === "WARN") {
    console.warn(line);
  } else {
    console.info(line);
  }
}
