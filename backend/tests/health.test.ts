import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { disconnectDatabase } from "../src/config/database.js";

describe("health endpoints", () => {
  afterAll(async () => disconnectDatabase());

  it("reports service liveness", async () => {
    const response = await request(app).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok", service: "societal-challenge-platform-api" });
  });

  it("does not claim database health without a successful query", async () => {
    const response = await request(app).get("/api/health/database");
    expect([200, 503]).toContain(response.status);
    if (response.status === 503) {
      expect(response.body).toEqual({ status: "unavailable", service: "societal-challenge-platform-api" });
    } else {
      expect(response.body.database).toBe("ok");
    }
  });
});
