import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { AppRoleCode, UserStatus } from "../generated/prisma/enums.js";
import { getPrisma } from "../config/database.js";
import { env } from "../config/env.js";
import { hashPassword, signAccessToken, verifyPassword } from "../utils/auth.js";
import type {
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResendOtpInput,
  ResetPasswordInput,
  VerifyEmailOtpInput,
} from "../validators/auth.validator.js";
import {
  AccountInactiveError,
  DuplicateEmailError,
  EmailNotVerifiedError,
  InvalidCredentialsError,
  InvalidOtpError,
  RoleMismatchError,
} from "./auth.errors.js";
import { sendPasswordResetOtpEmail, sendVerificationOtpEmail } from "./email.service.js";

const publicUserSelect = {
  id: true,
  email: true,
  status: true,
  emailVerifiedAt: true,
  profile: {
    select: {
      displayName: true,
      bio: true,
      phone: true,
      country: true,
      region: true,
      city: true,
      websiteUrl: true,
    },
  },
  roles: { select: { role: { select: { code: true } } } },
} as const;

type PublicUserRecord = {
  id: string;
  email: string;
  status: UserStatus;
  emailVerifiedAt?: Date | null;
  profile: {
    displayName: string;
    bio: string | null;
    phone: string | null;
    country: string | null;
    region: string | null;
    city: string | null;
    websiteUrl: string | null;
  } | null;
  roles: { role: { code: AppRoleCode } }[];
};

export interface SafeUser {
  id: string;
  name: string | null;
  email: string;
  roles: AppRoleCode[];
  status: UserStatus;
  profile: PublicUserRecord["profile"];
}

function toSafeUser(user: PublicUserRecord): SafeUser {
  return {
    id: user.id,
    name: user.profile?.displayName ?? null,
    email: user.email,
    roles: user.roles.map(({ role }) => role.code),
    status: user.status,
    profile: user.profile,
  };
}

function hashOtp(email: string, otp: string): string {
  return createHash("sha256").update(`${email}:${otp}`).digest("hex");
}

async function issueAndSendOtp(userId: string, email: string, name: string): Promise<void> {
  const prisma = getPrisma();
  const otp = String(randomInt(100000, 1000000));
  const otpHash = hashOtp(email, otp);
  const expiresAt = new Date(Date.now() + env.OTP_EXPIRY_MINUTES * 60_000);

  if (prisma.emailVerificationOtp) {
    await prisma.emailVerificationOtp.updateMany({
      where: { userId, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    await prisma.emailVerificationOtp.create({
      data: { userId, email, otpHash, expiresAt },
    });
    await sendVerificationOtpEmail({ to: email, name, otp, expiresInMinutes: env.OTP_EXPIRY_MINUTES });
  }
}

export async function registerUser(input: RegisterInput): Promise<{
  user: SafeUser;
  requiresEmailVerification: boolean;
  requiresApproval: boolean;
  approvalStatus: "APPROVED" | "PENDING_APPROVAL";
}> {
  const prisma = getPrisma();
  const existingUser = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true, emailVerifiedAt: true },
  });
  if (existingUser && existingUser.emailVerifiedAt !== null) {
    throw new DuplicateEmailError();
  }

  const requestedRole = input.role as AppRoleCode;
  if (requestedRole === AppRoleCode.PLATFORM_ADMIN) {
    throw new Error("Platform administrator accounts cannot be created via public registration.");
  }

  const assignedRole = await prisma.role.findUnique({ where: { code: requestedRole }, select: { id: true } });
  if (!assignedRole) throw new Error("The selected registration role is not configured.");

  const requiresApproval = requestedRole === AppRoleCode.GOVERNMENT_REVIEWER;
  const passwordHash = await hashPassword(input.password);
  try {
    let user: PublicUserRecord;
    if (existingUser) {
      user = await prisma.$transaction(async (tx) => {
        await tx.userRole.deleteMany({ where: { userId: existingUser.id } });
        return tx.user.update({
          where: { id: existingUser.id },
          data: {
            passwordHash,
            status: requiresApproval ? UserStatus.SUSPENDED : UserStatus.ACTIVE,
            profile: { upsert: { create: { displayName: input.name }, update: { displayName: input.name } } },
            roles: { create: { role: { connect: { id: assignedRole.id } } } },
          },
          select: publicUserSelect,
        });
      });
    } else {
      user = await prisma.user.create({
        data: {
          email: input.email,
          passwordHash,
          status: requiresApproval ? UserStatus.SUSPENDED : UserStatus.ACTIVE,
          profile: { create: { displayName: input.name } },
          roles: { create: { role: { connect: { id: assignedRole.id } } } },
        },
        select: publicUserSelect,
      });
    }

    await issueAndSendOtp(user.id, user.email, input.name);

    return {
      user: toSafeUser(user),
      requiresEmailVerification: true,
      requiresApproval,
      approvalStatus: requiresApproval ? "PENDING_APPROVAL" : "APPROVED",
    };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      throw new DuplicateEmailError();
    }
    throw error;
  }
}

export async function verifyEmailOtp(input: VerifyEmailOtpInput): Promise<{
  verified: boolean;
  requiresApproval: boolean;
  user: SafeUser;
  accessToken?: string;
  tokenType?: "Bearer";
  expiresIn?: string;
}> {
  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: publicUserSelect,
  });
  if (!user) throw new InvalidOtpError();

  const record = await prisma.emailVerificationOtp.findFirst({
    where: { userId: user.id, email: input.email, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!record || record.expiresAt <= new Date() || record.attempts >= 5) {
    throw new InvalidOtpError();
  }

  const candidateHash = Buffer.from(hashOtp(input.email, input.otp), "hex");
  const expectedHash = Buffer.from(record.otpHash, "hex");
  if (candidateHash.length !== expectedHash.length || !timingSafeEqual(candidateHash, expectedHash)) {
    await prisma.emailVerificationOtp.update({
      where: { id: record.id },
      data: { attempts: { increment: 1 } },
    });
    throw new InvalidOtpError();
  }

  const updatedUser = await prisma.$transaction(async (tx) => {
    await tx.emailVerificationOtp.update({
      where: { id: record.id },
      data: { consumedAt: new Date() },
    });
    return tx.user.update({
      where: { id: user.id },
      data: {
        emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
        lastLoginAt: new Date(),
      },
      select: publicUserSelect,
    });
  });

  if (updatedUser.status !== UserStatus.ACTIVE) {
    return {
      verified: true,
      requiresApproval: true,
      user: toSafeUser(updatedUser),
    };
  }

  const roles = updatedUser.roles.map(({ role }) => role.code);
  const accessToken = signAccessToken(updatedUser.id, roles);
  return {
    verified: true,
    requiresApproval: false,
    user: toSafeUser(updatedUser),
    accessToken,
    tokenType: "Bearer",
    expiresIn: env.JWT_ACCESS_TOKEN_TTL,
  };
}

export async function resendVerificationOtp(input: ResendOtpInput): Promise<void> {
  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true, email: true, emailVerifiedAt: true, profile: { select: { displayName: true } } },
  });
  if (!user || user.emailVerifiedAt !== null) {
    return;
  }
  await issueAndSendOtp(user.id, user.email, user.profile?.displayName ?? "User");
}

export async function loginUser(input: LoginInput): Promise<{ user: SafeUser; accessToken: string; tokenType: "Bearer"; expiresIn: string }> {
  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: { ...publicUserSelect, passwordHash: true },
  });
  const passwordMatches = await verifyPassword(input.password, user?.passwordHash);

  if (!user || !passwordMatches) {
    throw new InvalidCredentialsError();
  }
  if (user.emailVerifiedAt === null) {
    throw new EmailNotVerifiedError();
  }
  if (user.status !== UserStatus.ACTIVE) {
    throw new AccountInactiveError();
  }

  const roles = user.roles.map(({ role }) => role.code);
  if (input.role && !roles.includes(input.role as AppRoleCode)) {
    throw new RoleMismatchError();
  }

  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() }, select: { id: true } });
  const accessToken = signAccessToken(user.id, roles);
  return { user: toSafeUser(user), accessToken, tokenType: "Bearer", expiresIn: env.JWT_ACCESS_TOKEN_TTL };
}

export async function requestPasswordReset(input: ForgotPasswordInput): Promise<void> {
  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true, email: true, status: true, profile: { select: { displayName: true } } },
  });
  if (!user || user.status !== UserStatus.ACTIVE) {
    return;
  }

  const otp = String(randomInt(100000, 1000000));
  const otpHash = hashOtp(user.email, otp);
  const expiresAt = new Date(Date.now() + env.OTP_EXPIRY_MINUTES * 60_000);
  const requestId = randomBytes(4).toString("hex").toUpperCase();

  await prisma.passwordResetOtp.updateMany({
    where: { userId: user.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  await prisma.passwordResetOtp.create({
    data: { userId: user.id, email: user.email, otpHash, expiresAt },
  });
  await sendPasswordResetOtpEmail({
    to: user.email,
    name: user.profile?.displayName ?? "User",
    otp,
    requestId,
    expiresInMinutes: env.OTP_EXPIRY_MINUTES,
  });
}

export async function resetPasswordWithOtp(input: ResetPasswordInput): Promise<void> {
  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true, email: true, emailVerifiedAt: true },
  });
  if (!user) {
    throw new InvalidOtpError("Invalid or expired password reset code.");
  }

  const record = await prisma.passwordResetOtp.findFirst({
    where: { userId: user.id, email: input.email, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!record || record.expiresAt <= new Date() || record.attempts >= 5) {
    throw new InvalidOtpError("Invalid or expired password reset code.");
  }

  const candidateHash = Buffer.from(hashOtp(input.email, input.otp), "hex");
  const expectedHash = Buffer.from(record.otpHash, "hex");
  if (candidateHash.length !== expectedHash.length || !timingSafeEqual(candidateHash, expectedHash)) {
    await prisma.passwordResetOtp.update({
      where: { id: record.id },
      data: { attempts: { increment: 1 } },
    });
    throw new InvalidOtpError("Invalid or expired password reset code.");
  }

  const passwordHash = await hashPassword(input.newPassword);
  await prisma.$transaction(async (tx) => {
    await tx.passwordResetOtp.update({
      where: { id: record.id },
      data: { consumedAt: new Date() },
    });
    await tx.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
      },
      select: { id: true },
    });
  });
}

export async function loadActiveAuthContext(userId: string): Promise<{ userId: string; roles: AppRoleCode[] } | null> {
  const user = await getPrisma().user.findFirst({
    where: { id: userId, status: UserStatus.ACTIVE },
    select: { id: true, roles: { select: { role: { select: { code: true } } } } },
  });
  return user ? { userId: user.id, roles: user.roles.map(({ role }) => role.code) } : null;
}

export async function getSafeUser(userId: string): Promise<SafeUser | null> {
  const user = await getPrisma().user.findFirst({
    where: { id: userId, status: UserStatus.ACTIVE },
    select: publicUserSelect,
  });
  return user ? toSafeUser(user) : null;
}
