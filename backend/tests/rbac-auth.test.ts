import { beforeEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import request from "supertest";
import { env } from "../src/config/env.js";
import { signAccessToken } from "../src/utils/auth.js";
import type { AppRoleCode } from "../src/generated/prisma/enums.js";

const prisma = vi.hoisted(() => ({
  user: { findFirst: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
  challenge: { count: vi.fn(), findMany: vi.fn(), groupBy: vi.fn() },
  challengeReview: { groupBy: vi.fn(), findMany: vi.fn() },
  industryPartner: { findUnique: vi.fn() },
}));

vi.mock("../src/config/database.js", () => ({ getPrisma: () => prisma }));

import { app } from "../src/app.js";

const uid = "2f0a1096-80c6-46a1-a7e8-fb9d4ee99b01";

function mockRole(role: AppRoleCode) {
  prisma.user.findFirst.mockResolvedValue({
    id: uid,
    roles: [{ role: { code: role } }],
  });
}

describe("AUTH & 7-role RBAC matrix", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects missing fields, invalid email, weak password, and >72 byte password on register", async () => {
    expect((await request(app).post("/api/auth/register").send({})).status).toBe(400);
    expect((await request(app).post("/api/auth/register").send({ name: "A", email: "bad-email", password: "ValidPassword123!" })).status).toBe(400);
    expect((await request(app).post("/api/auth/register").send({ name: "A", email: "a@example.com", password: "short" })).status).toBe(400);
    expect((await request(app).post("/api/auth/register").send({ name: "A", email: "a@example.com", password: "x".repeat(73) })).status).toBe(400);
  });

  it("rejects missing, malformed, invalid, and expired JWTs on /api/auth/me", async () => {
    expect((await request(app).get("/api/auth/me")).status).toBe(401);
    expect((await request(app).get("/api/auth/me").set("Authorization", "Token abc")).status).toBe(401);
    expect((await request(app).get("/api/auth/me").set("Authorization", "Bearer not-a-jwt")).status).toBe(401);

    const expired = jwt.sign({ roles: ["CITIZEN"] }, env.JWT_SECRET!, {
      algorithm: "HS256",
      subject: uid,
      expiresIn: -10,
      issuer: "societal-challenge-platform",
      audience: "societal-challenge-platform-api",
    });
    expect((await request(app).get("/api/auth/me").set("Authorization", `Bearer ${expired}`)).status).toBe(401);
  });

  it("enforces role permissions across all 7 platform roles", async () => {
    const token = signAccessToken(uid, ["CITIZEN"]);

    // 1. PLATFORM_ADMIN allowed on /admin-check, /government/challenges, /analytics/government; forbidden on /challenges (CITIZEN-only)
    mockRole("PLATFORM_ADMIN");
    prisma.challenge.count.mockResolvedValue(0);
    prisma.challenge.findMany.mockResolvedValue([]);
    prisma.challenge.groupBy.mockResolvedValue([]);
    prisma.challengeReview.groupBy.mockResolvedValue([]);
    prisma.challengeReview.findMany.mockResolvedValue([]);
    expect((await request(app).get("/api/auth/admin-check").set("Authorization", `Bearer ${token}`)).status).toBe(200);
    expect((await request(app).get("/api/government/challenges").set("Authorization", `Bearer ${token}`)).status).toBe(200);
    expect((await request(app).get("/api/analytics/government").set("Authorization", `Bearer ${token}`)).status).toBe(200);
    expect((await request(app).post("/api/challenges").set("Authorization", `Bearer ${token}`).send({})).status).toBe(403);

    // 2. GOVERNMENT_REVIEWER allowed on /government/challenges & /analytics/government; forbidden on /admin-check & /universities POST
    mockRole("GOVERNMENT_REVIEWER");
    expect((await request(app).get("/api/government/challenges").set("Authorization", `Bearer ${token}`)).status).toBe(200);
    expect((await request(app).get("/api/analytics/government").set("Authorization", `Bearer ${token}`)).status).toBe(200);
    expect((await request(app).get("/api/auth/admin-check").set("Authorization", `Bearer ${token}`)).status).toBe(403);
    expect((await request(app).post("/api/universities").set("Authorization", `Bearer ${token}`).send({})).status).toBe(403);

    // 3. UNIVERSITY_ADMIN forbidden on /admin-check, /government/challenges, /universities POST, /students/profile POST
    mockRole("UNIVERSITY_ADMIN");
    expect((await request(app).get("/api/auth/admin-check").set("Authorization", `Bearer ${token}`)).status).toBe(403);
    expect((await request(app).get("/api/government/challenges").set("Authorization", `Bearer ${token}`)).status).toBe(403);
    expect((await request(app).post("/api/universities").set("Authorization", `Bearer ${token}`).send({})).status).toBe(403);
    expect((await request(app).post("/api/students/profile").set("Authorization", `Bearer ${token}`).send({})).status).toBe(403);

    // 4. STUDENT forbidden on /mentors/profile, /industry/partners, /government/challenges; passes role check on /students/profile (400 validation)
    mockRole("STUDENT");
    expect((await request(app).post("/api/mentors/profile").set("Authorization", `Bearer ${token}`).send({})).status).toBe(403);
    expect((await request(app).post("/api/industry/partners").set("Authorization", `Bearer ${token}`).send({})).status).toBe(403);
    expect((await request(app).get("/api/government/challenges").set("Authorization", `Bearer ${token}`)).status).toBe(403);
    expect((await request(app).post("/api/students/profile").set("Authorization", `Bearer ${token}`).send({})).status).toBe(400);

    // 5. FACULTY_MENTOR forbidden on /students/profile, /government/challenges; passes role check on /mentors/profile (400 validation)
    mockRole("FACULTY_MENTOR");
    expect((await request(app).post("/api/students/profile").set("Authorization", `Bearer ${token}`).send({})).status).toBe(403);
    expect((await request(app).get("/api/government/challenges").set("Authorization", `Bearer ${token}`)).status).toBe(403);
    expect((await request(app).post("/api/mentors/profile").set("Authorization", `Bearer ${token}`).send({})).status).toBe(400);

    // 6. INDUSTRY_PARTNER forbidden on /government/challenges, /students/profile; passes role check on /industry/partners (400 validation)
    mockRole("INDUSTRY_PARTNER");
    expect((await request(app).get("/api/government/challenges").set("Authorization", `Bearer ${token}`)).status).toBe(403);
    expect((await request(app).post("/api/students/profile").set("Authorization", `Bearer ${token}`).send({})).status).toBe(403);
    expect((await request(app).post("/api/industry/partners").set("Authorization", `Bearer ${token}`).send({})).status).toBe(400);

    // 7. CITIZEN forbidden on all privileged routes
    mockRole("CITIZEN");
    expect((await request(app).get("/api/auth/admin-check").set("Authorization", `Bearer ${token}`)).status).toBe(403);
    expect((await request(app).get("/api/government/challenges").set("Authorization", `Bearer ${token}`)).status).toBe(403);
    expect((await request(app).get("/api/analytics/government").set("Authorization", `Bearer ${token}`)).status).toBe(403);
    expect((await request(app).post("/api/universities").set("Authorization", `Bearer ${token}`).send({})).status).toBe(403);
    expect((await request(app).post("/api/industry/partners").set("Authorization", `Bearer ${token}`).send({})).status).toBe(403);
  });

  it("returns 413 with a safe JSON error for oversized JSON request bodies", async () => {
    const oversized = JSON.stringify({ data: "x".repeat(1_200_000) });
    const res = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send(oversized);
    expect(res.status).toBe(413);
    expect(res.body).toEqual({ error: { message: "Request body is too large." } });
  });
});
