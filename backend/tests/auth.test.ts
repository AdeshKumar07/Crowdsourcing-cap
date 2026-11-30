import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { hashPassword, signAccessToken } from "../src/utils/auth.js";

const prisma = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  role: { findUnique: vi.fn() },
}));

vi.mock("../src/config/database.js", () => ({ getPrisma: () => prisma }));

import { app } from "../src/app.js";

const userId = "2f0a1096-80c6-46a1-a7e8-fb9d4ee99b01";
const safeUser = {
  id: userId,
  email: "person@example.com",
  status: "ACTIVE",
  profile: { displayName: "Example Person", bio: null, phone: null, country: null, region: null, city: null, websiteUrl: null },
  roles: [{ role: { code: "CITIZEN" } }],
};

describe("authentication and authorization", () => {
  beforeEach(() => vi.clearAllMocks());

  it("registers a normalized email, hashes the password, and assigns only CITIZEN", async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.role.findUnique.mockResolvedValue({ id: "bf6b9655-6d70-44fb-8ff3-3b3b4f1124ce" });
    prisma.user.create.mockImplementation(async ({ data }: { data: Record<string, any> }) => {
      expect(data.email).toBe("person@example.com");
      expect(data.passwordHash).not.toBe("Long secure password 123!");
      expect(data.passwordHash).toMatch(/^\$2[aby]\$/);
      expect(data.roles.create.role.connect).toEqual({ id: "bf6b9655-6d70-44fb-8ff3-3b3b4f1124ce" });
      return safeUser;
    });

    const response = await request(app).post("/api/auth/register").send({
      name: "Example Person",
      email: "  PERSON@EXAMPLE.COM ",
      password: "Long secure password 123!",
    });

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({ id: userId, email: "person@example.com", roles: ["CITIZEN"] });
    expect(JSON.stringify(response.body)).not.toContain("passwordHash");
  });

  it("rejects role assignment in registration input", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "Example Person",
      email: "person@example.com",
      password: "Long secure password 123!",
      roles: ["PLATFORM_ADMIN"],
    });
    expect(response.status).toBe(400);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it("returns a conflict for an already-registered normalized email", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: userId });
    const response = await request(app).post("/api/auth/register").send({
      name: "Example Person",
      email: "PERSON@EXAMPLE.COM",
      password: "Long secure password 123!",
    });
    expect(response.status).toBe(409);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it("returns a bearer token on valid login and only current DB roles authorize", async () => {
    const passwordHash = await hashPassword("Long secure password 123!");
    prisma.user.findUnique.mockResolvedValue({ ...safeUser, passwordHash });
    prisma.user.update.mockResolvedValue({ id: userId });

    const login = await request(app).post("/api/auth/login").send({
      email: "PERSON@EXAMPLE.COM",
      password: "Long secure password 123!",
    });
    expect(login.status).toBe(200);
    expect(login.body.accessToken).toEqual(expect.any(String));
    expect(login.body.tokenType).toBe("Bearer");
    expect(JSON.stringify(login.body)).not.toContain("passwordHash");

    const forgedRoleToken = signAccessToken(userId, ["PLATFORM_ADMIN"]);
    prisma.user.findFirst.mockResolvedValueOnce({ id: userId, roles: [{ role: { code: "CITIZEN" } }] });
    const adminCheck = await request(app).get("/api/auth/admin-check").set("Authorization", `Bearer ${forgedRoleToken}`);
    expect(adminCheck.status).toBe(403);

    prisma.user.findFirst.mockResolvedValueOnce({ id: userId, roles: [{ role: { code: "PLATFORM_ADMIN" } }] });
    const currentAdmin = await request(app)
      .get("/api/auth/admin-check")
      .set("Authorization", `Bearer ${signAccessToken(userId, ["CITIZEN"])}`);
    expect(currentAdmin.status).toBe(200);

    prisma.user.findFirst.mockResolvedValueOnce({ id: userId, roles: [{ role: { code: "CITIZEN" } }] });
    const verify = await request(app).get("/api/auth/verify").set("Authorization", `Bearer ${login.body.accessToken}`);
    expect(verify.status).toBe(200);
    expect(verify.body).toMatchObject({ authenticated: true, userId, roles: ["CITIZEN"] });
  });

  it("uses a generic response for invalid credentials", async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    const response = await request(app).post("/api/auth/login").send({ email: "missing@example.com", password: "Some password" });
    expect(response.status).toBe(401);
    expect(response.body.error.message).toBe("Invalid email or password.");
  });

  it("requires authentication for profile access and returns a safe profile", async () => {
    const anonymous = await request(app).get("/api/auth/me");
    expect(anonymous.status).toBe(401);

    const token = signAccessToken(userId, ["CITIZEN"]);
    prisma.user.findFirst
      .mockResolvedValueOnce({ id: userId, roles: [{ role: { code: "CITIZEN" } }] })
      .mockResolvedValueOnce(safeUser);
    const response = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`);
    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({ id: userId, name: "Example Person", roles: ["CITIZEN"] });
    expect(JSON.stringify(response.body)).not.toContain("passwordHash");
  });
});
