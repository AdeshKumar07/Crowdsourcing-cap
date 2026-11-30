import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../src/app.js";
import * as authService from "../src/services/auth.service.js";
import * as healthRepository from "../src/repositories/health.repository.js";
import { resetMonitoringForTests, triggerAlert } from "../src/services/monitoring.service.js";
import { signAccessToken } from "../src/utils/auth.js";
import { redactSensitive } from "../src/utils/logger.js";

describe("Module 17 monitoring, logging, readiness, metrics, and alerting", () => {
  beforeEach(() => {
    resetMonitoringForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("propagates X-Request-Id and returns 200 on liveness", async () => {
    const res = await request(app).get("/api/health").set("X-Request-Id", "req-corr-123");
    expect(res.status).toBe(200);
    expect(res.headers["x-request-id"]).toBe("req-corr-123");
    expect(res.body.status).toBe("ok");
  });

  it("reports readiness 200 when DB succeeds and 503 when DB fails", async () => {
    vi.spyOn(healthRepository, "queryDatabase").mockResolvedValueOnce(true);
    const okRes = await request(app).get("/api/health/ready");
    expect(okRes.status).toBe(200);
    expect(okRes.body.status).toBe("ready");
    expect(okRes.body.dependencies.database).toBe("ok");

    vi.spyOn(healthRepository, "queryDatabase").mockResolvedValueOnce(false);
    const failRes = await request(app).get("/api/health/ready");
    expect(failRes.status).toBe(503);
    expect(failRes.body.status).toBe("not_ready");
    expect(failRes.body.dependencies.database).toBe("unavailable");
  });

  it("recovers AI health after a simulated AI outage", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    const downRes = await request(app).get("/api/health/ai");
    expect(downRes.status).toBe(503);

    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ status: "ok", geminiConfigured: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const upRes = await request(app).get("/api/health/ai");
    expect(upRes.status).toBe(200);
    expect(upRes.body.aiService).toBe("ok");
  });

  it("redacts sensitive keys in structured log metadata", () => {
    const redacted = redactSensitive({
      password: "secret-password",
      authorization: "Bearer abc",
      aiServiceToken: "tok-123",
      serviceRoleKey: "sb-key",
      nested: { apiKey: "gem-123", safeField: "visible" },
    }) as Record<string, unknown>;

    expect(redacted.password).toBe("[REDACTED]");
    expect(redacted.authorization).toBe("[REDACTED]");
    expect(redacted.aiServiceToken).toBe("[REDACTED]");
    expect(redacted.serviceRoleKey).toBe("[REDACTED]");
    expect((redacted.nested as Record<string, unknown>).apiKey).toBe("[REDACTED]");
    expect((redacted.nested as Record<string, unknown>).safeField).toBe("visible");
  });

  it("restricts /api/monitoring/* strictly to PLATFORM_ADMIN", async () => {
    const unauth = await request(app).get("/api/monitoring/overview");
    expect(unauth.status).toBe(401);

    const citizenId = "11111111-1111-4111-8111-111111111111";
    const adminId = "22222222-2222-4222-8222-222222222222";
    vi.spyOn(authService, "loadActiveAuthContext").mockImplementation(async (userId: string) => {
      if (userId === citizenId) return { userId: citizenId, roles: ["CITIZEN"] };
      if (userId === adminId) return { userId: adminId, roles: ["PLATFORM_ADMIN"] };
      return null;
    });

    vi.spyOn(healthRepository, "queryDatabase").mockResolvedValue(true);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ status: "ok" }), { status: 200 }),
    );

    const citizenToken = signAccessToken(citizenId, ["CITIZEN"]);
    const forbidden = await request(app)
      .get("/api/monitoring/overview")
      .set("Authorization", `Bearer ${citizenToken}`);
    expect(forbidden.status).toBe(403);

    const adminToken = signAccessToken(adminId, ["PLATFORM_ADMIN"]);
    const okOverview = await request(app)
      .get("/api/monitoring/overview")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(okOverview.status).toBe(200);
    expect(okOverview.body.data.services.backend).toBe("ok");
    expect(okOverview.body.data.services.database).toBe("ok");

    const okProm = await request(app)
      .get("/api/monitoring/metrics?format=prometheus")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(okProm.status).toBe(200);
    expect(okProm.text).toContain("sih_http_requests_total");
  });

  it("suppresses duplicate alert flooding within the cooldown window", () => {
    const first = triggerAlert("db_down", "ERROR", "Database unreachable");
    const second = triggerAlert("db_down", "ERROR", "Database unreachable");
    expect(first).toBe(true);
    expect(second).toBe(false);
  });
});
