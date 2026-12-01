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

  it("allows PLATFORM_ADMIN to list, create, and toggle challenge categories", async () => {
    const adminId = "22222222-2222-4222-8222-222222222222";
    const catId = "44444444-4444-4444-8444-444444444444";
    vi.spyOn(authService, "loadActiveAuthContext").mockResolvedValue({ userId: adminId, roles: ["PLATFORM_ADMIN"] });

    vi.spyOn(databaseConfig, "getPrisma").mockReturnValue({
      challengeCategory: {
        findMany: vi.fn(async () => [
          { id: catId, name: "Rural Access", slug: "rural-access", description: null, isActive: true, createdAt: new Date() },
        ]),
        findUnique: vi.fn(async ({ where }: { where: { id?: string; slug?: string } }) =>
          where.id === catId ? { id: catId } : null,
        ),
        create: vi.fn(async ({ data }: { data: { name: string; slug: string; description: string | null; isActive: boolean } }) => ({
          id: catId,
          ...data,
          createdAt: new Date(),
        })),
        update: vi.fn(async ({ data }: { data: { isActive?: boolean } }) => ({
          id: catId,
          name: "Rural Access",
          slug: "rural-access",
          description: null,
          isActive: data.isActive ?? false,
          createdAt: new Date(),
        })),
      },
    } as never);

    const adminToken = signAccessToken(adminId, ["PLATFORM_ADMIN"]);
    const listRes = await request(app).get("/api/admin/categories").set("Authorization", `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);

    const createRes = await request(app)
      .post("/api/admin/categories")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Clean Tech", description: "Clean energy projects" });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.slug).toBe("clean-tech");

    const toggleRes = await request(app)
      .patch(`/api/admin/categories/${catId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(toggleRes.status).toBe(200);
    expect(toggleRes.body.data.isActive).toBe(false);
  });
});
