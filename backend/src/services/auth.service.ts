import { AppRoleCode, UserStatus } from "../generated/prisma/enums.js";
import { getPrisma } from "../config/database.js";
import { env } from "../config/env.js";
import { hashPassword, signAccessToken, verifyPassword } from "../utils/auth.js";
import type { LoginInput, RegisterInput } from "../validators/auth.validator.js";
import {
  AccountInactiveError,
  DuplicateEmailError,
  InvalidCredentialsError,
  RoleMismatchError,
} from "./auth.errors.js";

const publicUserSelect = {
  id: true,
  email: true,
  status: true,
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

export async function registerUser(input: RegisterInput): Promise<{
  user: SafeUser;
  requiresApproval: boolean;
  approvalStatus: "APPROVED" | "PENDING_APPROVAL";
}> {
  const prisma = getPrisma();
  const existingUser = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (existingUser) throw new DuplicateEmailError();

  const requestedRole = input.role as AppRoleCode;
  if (requestedRole === AppRoleCode.PLATFORM_ADMIN) {
    throw new Error("Platform administrator accounts cannot be created via public registration.");
  }

  const assignedRole = await prisma.role.findUnique({ where: { code: requestedRole }, select: { id: true } });
  if (!assignedRole) throw new Error("The selected registration role is not configured.");

  const requiresApproval = requestedRole === AppRoleCode.GOVERNMENT_REVIEWER;
  const passwordHash = await hashPassword(input.password);
  try {
    const user = await prisma.user.create({
      data: {
        email: input.email,
        passwordHash,
        status: requiresApproval ? UserStatus.SUSPENDED : UserStatus.ACTIVE,
        profile: { create: { displayName: input.name } },
        roles: { create: { role: { connect: { id: assignedRole.id } } } },
      },
      select: publicUserSelect,
    });
    return {
      user: toSafeUser(user),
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
  if (user.status !== UserStatus.ACTIVE) {
    throw new AccountInactiveError();
  }

  const roles = user.roles.map(({ role }) => role.code);
  if (!roles.includes(input.role as AppRoleCode)) {
    throw new RoleMismatchError();
  }

  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() }, select: { id: true } });
  const accessToken = signAccessToken(user.id, roles);
  return { user: toSafeUser(user), accessToken, tokenType: "Bearer", expiresIn: env.JWT_ACCESS_TOKEN_TTL };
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
