import { getDatabasePoolStats } from "../config/database.js";
import { env, storageConfigured } from "../config/env.js";
import { isAiServiceAvailable } from "./ai-health.service.js";
import { isDatabaseAvailable } from "./health.service.js";
import { logEvent } from "../utils/logger.js";

export type ComponentStatus = "ok" | "degraded" | "unavailable" | "unconfigured";

export interface SystemEventItem {
  timestamp: string;
  level: "INFO" | "WARN" | "ERROR";
  category: string;
  message: string;
  requestId?: string | undefined;
}

export interface ServiceErrorItem {
  timestamp: string;
  requestId?: string | undefined;
  method: string;
  path: string;
  status: number;
  category: string;
  message: string;
}

export interface AlertItem {
  timestamp: string;
  key: string;
  severity: "WARN" | "ERROR";
  message: string;
  occurrences: number;
}

const MAX_ITEMS = 25;
const SLOW_REQUEST_MS = Number(process.env.SLOW_REQUEST_THRESHOLD_MS ?? 1000);
const ALERT_COOLDOWN_MS = Number(process.env.ALERT_COOLDOWN_MS ?? 5 * 60 * 1000);
const ERROR_RATE_ALERT_THRESHOLD = Number(process.env.ERROR_RATE_ALERT_THRESHOLD ?? 0.25);

const state = {
  startedAt: new Date().toISOString(),
  totalRequests: 0,
  statusClasses: { "2xx": 0, "3xx": 0, "4xx": 0, "5xx": 0 },
  totalDurationMs: 0,
  slowRequests: 0,
  recentRequestTimestamps: [] as number[],
  dbQueryCount: 0,
  dbFailedCount: 0,
  dbLastDurationMs: null as number | null,
  dbLastStatus: "unknown" as "ok" | "unavailable" | "unknown",
  aiRequestCount: 0,
  aiSuccessCount: 0,
  aiFailureCount: 0,
  aiTimeoutCount: 0,
  aiTotalDurationMs: 0,
  aiLastStatus: "unknown" as "ok" | "unavailable" | "unknown",
  recentEvents: [] as SystemEventItem[],
  recentErrors: [] as ServiceErrorItem[],
  recentAlerts: [] as AlertItem[],
  lastAlertAt: new Map<string, number>(),
};

function pushBounded<T>(list: T[], item: T): void {
  list.unshift(item);
  if (list.length > MAX_ITEMS) list.length = MAX_ITEMS;
}

export function triggerAlert(key: string, severity: "WARN" | "ERROR", message: string): boolean {
  const now = Date.now();
  const last = state.lastAlertAt.get(key) ?? 0;
  if (now - last < ALERT_COOLDOWN_MS) {
    const existing = state.recentAlerts.find((item) => item.key === key);
    if (existing) existing.occurrences += 1;
    return false;
  }

  state.lastAlertAt.set(key, now);
  pushBounded(state.recentAlerts, {
    timestamp: new Date(now).toISOString(),
    key,
    severity,
    message,
    occurrences: 1,
  });
  pushBounded(state.recentEvents, {
    timestamp: new Date(now).toISOString(),
    level: severity,
    category: "alert",
    message: `[ALERT:${key}] ${message}`,
  });
  logEvent(severity, `Alert triggered: ${message}`, { errorCategory: "alert", alertKey: key });
  return true;
}

export function recordHttpRequest(params: {
  requestId: string;
  method: string;
  path: string;
  status: number;
  durationMs: number;
}): void {
  const now = Date.now();
  state.totalRequests += 1;
  state.totalDurationMs += params.durationMs;
  if (params.durationMs >= SLOW_REQUEST_MS) {
    state.slowRequests += 1;
    pushBounded(state.recentEvents, {
      timestamp: new Date(now).toISOString(),
      level: "WARN",
      category: "slow_request",
      message: `Slow request ${params.method} ${params.path} (${params.durationMs}ms)`,
      requestId: params.requestId,
    });
  }

  if (params.status >= 500) state.statusClasses["5xx"] += 1;
  else if (params.status >= 400) state.statusClasses["4xx"] += 1;
  else if (params.status >= 300) state.statusClasses["3xx"] += 1;
  else state.statusClasses["2xx"] += 1;

  state.recentRequestTimestamps.push(now);
  const cutoff = now - 60_000;
  while (state.recentRequestTimestamps.length > 0 && state.recentRequestTimestamps[0]! < cutoff) {
    state.recentRequestTimestamps.shift();
  }

  if (params.status >= 500) {
    pushBounded(state.recentErrors, {
      timestamp: new Date(now).toISOString(),
      requestId: params.requestId,
      method: params.method,
      path: params.path,
      status: params.status,
      category: "server_error",
      message: `HTTP ${params.status} on ${params.method} ${params.path}`,
    });
    const errorRate = state.totalRequests > 0 ? state.statusClasses["5xx"] / state.totalRequests : 0;
    if (state.totalRequests >= 10 && errorRate >= ERROR_RATE_ALERT_THRESHOLD) {
      triggerAlert(
        "high_api_error_rate",
        "ERROR",
        `High 5xx error rate detected (${Math.round(errorRate * 100)}%).`,
      );
    }
  }
}

export function recordErrorEvent(params: {
  requestId?: string | undefined;
  method: string;
  path: string;
  status: number;
  category: string;
  message: string;
}): void {
  const timestamp = new Date().toISOString();
  pushBounded(state.recentErrors, {
    timestamp,
    requestId: params.requestId,
    method: params.method,
    path: params.path,
    status: params.status,
    category: params.category,
    message: params.message,
  });
  pushBounded(state.recentEvents, {
    timestamp,
    level: params.status >= 500 ? "ERROR" : "WARN",
    category: params.category,
    message: params.message,
    requestId: params.requestId,
  });
}

export function recordDatabaseProbe(ok: boolean, durationMs: number): void {
  state.dbQueryCount += 1;
  state.dbLastDurationMs = durationMs;
  state.dbLastStatus = ok ? "ok" : "unavailable";
  if (!ok) {
    state.dbFailedCount += 1;
    triggerAlert("database_unavailable", "ERROR", "Supabase PostgreSQL health probe failed.");
  }
}

export function recordAiCall(params: { ok: boolean; durationMs: number; timedOut?: boolean }): void {
  state.aiRequestCount += 1;
  state.aiTotalDurationMs += params.durationMs;
  if (params.ok) {
    state.aiSuccessCount += 1;
    state.aiLastStatus = "ok";
  } else {
    state.aiFailureCount += 1;
    if (params.timedOut) state.aiTimeoutCount += 1;
    state.aiLastStatus = "unavailable";
    triggerAlert("ai_service_unavailable", "WARN", "AI microservice call failed or timed out.");
  }
}

export function recordAiProbe(ok: boolean): void {
  state.aiLastStatus = ok ? "ok" : "unavailable";
  if (!ok) {
    triggerAlert("ai_health_unavailable", "WARN", "AI microservice health probe returned unavailable.");
  }
}

export function getMetricsSnapshot() {
  const avgResponseMs = state.totalRequests > 0 ? Math.round(state.totalDurationMs / state.totalRequests) : 0;
  const errorRate = state.totalRequests > 0 ? Number((state.statusClasses["5xx"] / state.totalRequests).toFixed(4)) : 0;
  const avgAiDurationMs = state.aiRequestCount > 0 ? Math.round(state.aiTotalDurationMs / state.aiRequestCount) : 0;

  return {
    startedAt: state.startedAt,
    uptimeSeconds: Math.floor(process.uptime()),
    http: {
      totalRequests: state.totalRequests,
      statusClasses: { ...state.statusClasses },
      avgResponseMs,
      errorRate,
      slowRequests: state.slowRequests,
      requestsLastMinute: state.recentRequestTimestamps.length,
    },
    database: {
      status: state.dbLastStatus,
      queryCount: state.dbQueryCount,
      failedCount: state.dbFailedCount,
      lastQueryDurationMs: state.dbLastDurationMs,
      pool: getDatabasePoolStats(),
    },
    ai: {
      status: state.aiLastStatus,
      requestCount: state.aiRequestCount,
      successCount: state.aiSuccessCount,
      failureCount: state.aiFailureCount,
      timeoutCount: state.aiTimeoutCount,
      avgDurationMs: avgAiDurationMs,
    },
    storage: {
      configured: storageConfigured,
      bucket: env.SUPABASE_STORAGE_BUCKET && storageConfigured ? env.SUPABASE_STORAGE_BUCKET : null,
    },
    recentEvents: [...state.recentEvents],
    recentErrors: [...state.recentErrors],
    recentAlerts: [...state.recentAlerts],
  };
}

export function formatPrometheusMetrics(): string {
  const snap = getMetricsSnapshot();
  return [
    "# HELP sih_http_requests_total Total HTTP requests handled by the backend",
    "# TYPE sih_http_requests_total counter",
    `sih_http_requests_total ${snap.http.totalRequests}`,
    `sih_http_requests_5xx_total ${snap.http.statusClasses["5xx"]}`,
    `sih_http_slow_requests_total ${snap.http.slowRequests}`,
    `sih_http_avg_response_ms ${snap.http.avgResponseMs}`,
    `sih_db_probes_total ${snap.database.queryCount}`,
    `sih_db_probes_failed_total ${snap.database.failedCount}`,
    `sih_ai_requests_total ${snap.ai.requestCount}`,
    `sih_ai_requests_failed_total ${snap.ai.failureCount}`,
    `sih_ai_timeouts_total ${snap.ai.timeoutCount}`,
    `sih_process_uptime_seconds ${snap.uptimeSeconds}`,
  ].join("\n");
}

export async function getMonitoringOverview() {
  const dbStart = Date.now();
  let dbOk = false;
  try {
    dbOk = await isDatabaseAvailable();
  } catch {
    dbOk = false;
  }
  recordDatabaseProbe(dbOk, Date.now() - dbStart);

  const aiOk = await isAiServiceAvailable();
  recordAiProbe(aiOk);

  const databaseStatus: ComponentStatus = dbOk ? "ok" : "unavailable";
  const aiStatus: ComponentStatus = aiOk ? "ok" : "unavailable";
  const storageStatus: ComponentStatus = storageConfigured ? "ok" : "unconfigured";

  const overallStatus: "ok" | "degraded" | "unavailable" =
    !dbOk ? "unavailable" : !aiOk || !storageConfigured ? "degraded" : "ok";

  return {
    checkedAt: new Date().toISOString(),
    overallStatus,
    services: {
      backend: "ok" as ComponentStatus,
      database: databaseStatus,
      aiService: aiStatus,
      storage: storageStatus,
    },
    metrics: getMetricsSnapshot(),
  };
}

export function resetMonitoringForTests(): void {
  state.totalRequests = 0;
  state.statusClasses = { "2xx": 0, "3xx": 0, "4xx": 0, "5xx": 0 };
  state.totalDurationMs = 0;
  state.slowRequests = 0;
  state.recentRequestTimestamps = [];
  state.dbQueryCount = 0;
  state.dbFailedCount = 0;
  state.dbLastDurationMs = null;
  state.dbLastStatus = "unknown";
  state.aiRequestCount = 0;
  state.aiSuccessCount = 0;
  state.aiFailureCount = 0;
  state.aiTimeoutCount = 0;
  state.aiTotalDurationMs = 0;
  state.aiLastStatus = "unknown";
  state.recentEvents = [];
  state.recentErrors = [];
  state.recentAlerts = [];
  state.lastAlertAt.clear();
}
