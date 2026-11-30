import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { app } from "../src/app.js";
import * as databaseConfig from "../src/config/database.js";
import * as authService from "../src/services/auth.service.js";
import type { AppRoleCode } from "../src/generated/prisma/enums.js";
import { signAccessToken } from "../src/utils/auth.js";

describe("Admin user & role management RBAC (/api/admin/*)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects unauthenticated requests with 401 and non-admin roles with 403", async () => {
    const anon = await request(app).get("/api/admin/users");
    expect(anon.status).toBe(401);

    const nonAdmins: AppRoleCode[] = [
      "CITIZEN",
      "STUDENT",
      "FACULTY_MENTOR",
      "UNIVERSITY_ADMIN",
      "GOVERNMENT_REVIEWER",
      "INDUSTRY_PARTNER",
    ];
    for (const role of nonAdmins) {
      const uid = "11111111-1111-4111-8111-111111111111";
      vi.spyOn(authService, "loadActiveAuthContext").mockResolvedValueOnce({ userId: uid, roles: [role] });
      const res = await request(app)
        .get("/api/admin/users")
        .set("Authorization", `Bearer ${signAccessToken(uid, [role])}`);
      expect(res.status).toBe(403);
    }
  });

  it("allows PLATFORM_ADMIN to list users safely, approve pending users, and blocks self-suspension", async () => {
    const adminId = "22222222-2222-4222-8222-222222222222";
    const targetId = "33333333-3333-4333-8333-333333333333";
    vi.spyOn(authService, "loadActiveAuthContext").mockResolvedValue({ userId: adminId, roles: ["PLATFORM_ADMIN"] });

    vi.spyOn(databaseConfig, "getPrisma").mockReturnValue({
      user: {
        findMany: vi.fn(async () => [
          {
            id: targetId,
            email: "gov@example.com",
            status: "SUSPENDED",
            emailVerifiedAt: null,
            lastLoginAt: null,
            createdAt: new Date(),
            profile: { displayName: "Gov Pending" },
            roles: [{ role: { code: "GOVERNMENT_REVIEWER" } }],
          },
        ]),
        findUnique: vi.fn(async () => ({ id: targetId })),
        update: vi.fn(async () => ({
          id: targetId,
          email: "gov@example.com",
          status: "ACTIVE",
          profile: { displayName: "Gov Pending" },
          roles: [{ role: { code: "GOVERNMENT_REVIEWER" } }],
        })),
      },
      userRole: {
        groupBy: vi.fn(async () => [{ roleId: "r1", _count: { userId: 1 } }]),
      },
      role: {
        findMany: vi.fn(async () => [{ id: "r1", code: "GOVERNMENT_REVIEWER" }]),
      },
    } as never);

    const adminToken = signAccessToken(adminId, ["PLATFORM_ADMIN"]);
    const listRes = await request(app).get("/api/admin/users").set("Authorization", `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.pendingApprovals).toBe(1);
    expect(JSON.stringify(listRes.body)).not.toContain("passwordHash");

    const approveRes = await request(app)
      .patch(`/api/admin/users/${targetId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "ACTIVE" });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe("ACTIVE");

    const selfSuspend = await request(app)
      .patch(`/api/admin/users/${adminId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "SUSPENDED" });
    expect(selfSuspend.status).toBe(400);
  });
});
