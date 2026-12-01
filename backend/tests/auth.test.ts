import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { hashPassword, signAccessToken } from "../src/utils/auth.js";
import { registerSchema } from "../src/validators/auth.validator.js";

const sendVerificationOtpEmailMock = vi.hoisted(() => vi.fn(async () => undefined));
const sendPasswordResetOtpEmailMock = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("../src/services/email.service.js", () => ({
  sendVerificationOtpEmail: sendVerificationOtpEmailMock,
  sendPasswordResetOtpEmail: sendPasswordResetOtpEmailMock,
}));

const prisma = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  role: { findUnique: vi.fn() },
  emailVerificationOtp: {
    updateMany: vi.fn(async () => ({ count: 0 })),
    create: vi.fn(async () => ({ id: "otp-id" })),
    findFirst: vi.fn(),
    update: vi.fn(),
  },
  passwordResetOtp: {
    updateMany: vi.fn(async () => ({ count: 0 })),
    create: vi.fn(async () => ({ id: "reset-otp-id" })),
    findFirst: vi.fn(),
    update: vi.fn(),
  },
  $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(prisma)),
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
      role: "CITIZEN",
    });

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({ id: userId, email: "person@example.com", roles: ["CITIZEN"] });
    expect(response.body.requiresApproval).toBe(false);
    expect(JSON.stringify(response.body)).not.toContain("passwordHash");
  });

  it("rejects missing, invalid, or PLATFORM_ADMIN role assignment in registration input", async () => {
    expect(
      registerSchema.safeParse({
        name: "Example Person",
        email: "person@example.com",
        password: "Long secure password 123!",
      }).success,
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        name: "Example Person",
        email: "person@example.com",
        password: "Long secure password 123!",
        role: "CITIZEN",
        roles: ["PLATFORM_ADMIN"],
      }).success,
    ).toBe(false);

    const adminRole = await request(app).post("/api/auth/register").send({
      name: "Example Person",
      email: "person@example.com",
      password: "Long secure password 123!",
      role: "PLATFORM_ADMIN",
    });
    expect(adminRole.status).toBe(400);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it("creates GOVERNMENT_REVIEWER as pending approval without immediate active login", async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.role.findUnique.mockResolvedValue({ id: "gov-role-id" });
    prisma.user.create.mockImplementation(async ({ data }: { data: Record<string, any> }) => {
      expect(data.status).toBe("SUSPENDED");
      return { ...safeUser, status: "SUSPENDED", roles: [{ role: { code: "GOVERNMENT_REVIEWER" } }] };
    });

    const reg = await request(app).post("/api/auth/register").send({
      name: "Gov Reviewer",
      email: "gov@example.com",
      password: "Long secure password 123!",
      role: "GOVERNMENT_REVIEWER",
    });
    expect(reg.status).toBe(201);
    expect(reg.body.requiresApproval).toBe(true);
    expect(reg.body.approvalStatus).toBe("PENDING_APPROVAL");
  });

  it("returns a conflict for an already-registered normalized email", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: userId, emailVerifiedAt: new Date() });
    const response = await request(app).post("/api/auth/register").send({
      name: "Example Person",
      email: "PERSON@EXAMPLE.COM",
      password: "Long secure password 123!",
      role: "CITIZEN",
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
      role: "CITIZEN",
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
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "missing@example.com", password: "Some password", role: "CITIZEN" });
    expect(response.status).toBe(401);
    expect(response.body.error.message).toBe("Invalid email or password.");
  });

  it("logs in without role selector using registered role, rejects role mismatch/inactive, and supports forgot/reset password", async () => {
    const passwordHash = await hashPassword("Long secure password 123!");
    prisma.user.findUnique.mockResolvedValueOnce({ ...safeUser, passwordHash });
    prisma.user.update.mockResolvedValue({ id: userId });
    const rolelessLogin = await request(app).post("/api/auth/login").send({
      email: "person@example.com",
      password: "Long secure password 123!",
    });
    expect(rolelessLogin.status).toBe(200);
    expect(rolelessLogin.body.user.roles).toEqual(["CITIZEN"]);

    prisma.user.findUnique.mockResolvedValueOnce({ ...safeUser, passwordHash });
    const mismatch = await request(app).post("/api/auth/login").send({
      email: "person@example.com",
      password: "Long secure password 123!",
      role: "GOVERNMENT_REVIEWER",
    });
    expect(mismatch.status).toBe(403);
    expect(mismatch.body.error.message).toContain("not registered with the selected role");

    prisma.user.findUnique.mockResolvedValueOnce({ ...safeUser, status: "SUSPENDED", passwordHash });
    const inactive = await request(app).post("/api/auth/login").send({
      email: "person@example.com",
      password: "Long secure password 123!",
    });
    expect(inactive.status).toBe(403);

    prisma.user.findUnique.mockResolvedValueOnce({
      ...safeUser,
      roles: [{ role: { code: "PLATFORM_ADMIN" } }],
      passwordHash,
    });
    prisma.user.update.mockResolvedValue({ id: userId });
    const adminLogin = await request(app).post("/api/auth/login").send({
      email: "person@example.com",
      password: "Long secure password 123!",
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.roles).toEqual(["PLATFORM_ADMIN"]);

    prisma.user.findUnique.mockResolvedValueOnce({
      id: userId,
      email: "person@example.com",
      status: "ACTIVE",
      profile: { displayName: "Example Person" },
    });
    const forgotRes = await request(app).post("/api/auth/forgot-password").send({ email: "person@example.com" });
    expect(forgotRes.status).toBe(200);
    expect(sendPasswordResetOtpEmailMock).toHaveBeenCalledTimes(1);

    const resetHash = createHash("sha256").update("person@example.com:654321").digest("hex");
    prisma.user.findUnique.mockResolvedValueOnce({ id: userId, email: "person@example.com", emailVerifiedAt: new Date() });
    prisma.passwordResetOtp.findFirst.mockResolvedValueOnce({
      id: "reset-1",
      otpHash: resetHash,
      attempts: 0,
      expiresAt: new Date(Date.now() + 60_000),
      consumedAt: null,
    });
    const resetRes = await request(app).post("/api/auth/reset-password").send({
      email: "person@example.com",
      otp: "654321",
      newPassword: "BrandNewSecurePassword123!",
    });
    expect(resetRes.status).toBe(200);
  });

  it("blocks login for unverified email and verifies 6-digit OTP + platform chatbot", async () => {
    const passwordHash = await hashPassword("Long secure password 123!");
    prisma.user.findUnique.mockResolvedValueOnce({ ...safeUser, emailVerifiedAt: null, passwordHash });
    const blocked = await request(app).post("/api/auth/login").send({
      email: "person@example.com",
      password: "Long secure password 123!",
      role: "CITIZEN",
    });
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe("EMAIL_NOT_VERIFIED");

    const otpHash = createHash("sha256").update("person@example.com:123456").digest("hex");
    prisma.user.findUnique.mockResolvedValueOnce({ ...safeUser, emailVerifiedAt: null });
    prisma.emailVerificationOtp.findFirst.mockResolvedValueOnce({
      id: "otp-1",
      otpHash,
      attempts: 0,
      expiresAt: new Date(Date.now() + 60_000),
    });
    prisma.emailVerificationOtp.update.mockResolvedValueOnce({ id: "otp-1" });
    prisma.user.update.mockResolvedValueOnce({ ...safeUser, emailVerifiedAt: new Date() });

    const verifyOk = await request(app).post("/api/auth/verify-email-otp").send({
      email: "person@example.com",
      otp: "123456",
    });
    expect(verifyOk.status).toBe(200);
    expect(verifyOk.body.verified).toBe(true);
    expect(verifyOk.body.accessToken).toEqual(expect.any(String));

    const chatRes = await request(app).post("/api/ai/chat").send({
      message: "How does email OTP verification work?",
      currentPath: "/register",
    });
    expect(chatRes.status).toBe(200);
    expect(chatRes.body.data.reply.length).toBeGreaterThan(10);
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
