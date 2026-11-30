import { AppRoleCode, UserStatus } from "../generated/prisma/enums.js";
import { getPrisma } from "../config/database.js";

export class AdminBadRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdminBadRequestError";
  }
}

export class AdminNotFoundError extends Error {
  constructor(message = "User not found.") {
    super(message);
    this.name = "AdminNotFoundError";
  }
}

export async function listAdminUsers() {
  const prisma = getPrisma();
  const [users, roleCounts] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        email: true,
        status: true,
        emailVerifiedAt: true,
        lastLoginAt: true,
        createdAt: true,
        profile: { select: { displayName: true } },
        roles: { select: { role: { select: { code: true } } } },
      },
    }),
    prisma.userRole.groupBy({
      by: ["roleId"],
      _count: { userId: true },
    }),
  ]);

  const roleLookup = await prisma.role.findMany({ select: { id: true, code: true } });
  const roleCodeById = new Map(roleLookup.map((r) => [r.id, r.code]));

  const safeUsers = users.map((u) => ({
    id: u.id,
    name: u.profile?.displayName ?? null,
    email: u.email,
    status: u.status,
    emailVerifiedAt: u.emailVerifiedAt,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
    roles: u.roles.map(({ role }) => role.code),
  }));

  const byRole = roleCounts.map((rc) => ({
    role: roleCodeById.get(rc.roleId) ?? "UNKNOWN",
    count: rc._count.userId,
  }));

  const pendingApprovals = safeUsers.filter((u) => u.status === UserStatus.SUSPENDED).length;
  return { users: safeUsers, total: safeUsers.length, pendingApprovals, byRole };
}

export async function updateAdminUserStatus(targetUserId: string, actorUserId: string, status: UserStatus) {
  if (targetUserId === actorUserId && status !== UserStatus.ACTIVE) {
    throw new AdminBadRequestError("Administrators cannot suspend or deactivate their own account.");
  }
  const prisma = getPrisma();
  const existing = await prisma.user.findUnique({ where: { id: targetUserId }, select: { id: true } });
  if (!existing) throw new AdminNotFoundError();

  const updated = await prisma.user.update({
    where: { id: targetUserId },
    data: { status },
    select: {
      id: true,
      email: true,
      status: true,
      profile: { select: { displayName: true } },
      roles: { select: { role: { select: { code: true } } } },
    },
  });

  return {
    id: updated.id,
    name: updated.profile?.displayName ?? null,
    email: updated.email,
    status: updated.status,
    roles: updated.roles.map(({ role }) => role.code),
  };
}

export async function updateAdminUserRoles(targetUserId: string, actorUserId: string, roles: AppRoleCode[]) {
  const uniqueRoles = [...new Set(roles)];
  if (targetUserId === actorUserId && !uniqueRoles.includes(AppRoleCode.PLATFORM_ADMIN)) {
    throw new AdminBadRequestError("Administrators cannot remove their own PLATFORM_ADMIN role.");
  }
  const prisma = getPrisma();
  const existing = await prisma.user.findUnique({ where: { id: targetUserId }, select: { id: true } });
  if (!existing) throw new AdminNotFoundError();

  const roleRecords = await prisma.role.findMany({
    where: { code: { in: uniqueRoles } },
    select: { id: true, code: true },
  });
  if (roleRecords.length !== uniqueRoles.length) {
    throw new AdminBadRequestError("One or more specified roles are not configured.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.userRole.deleteMany({ where: { userId: targetUserId } });
    await tx.userRole.createMany({
      data: roleRecords.map((r) => ({ userId: targetUserId, roleId: r.id })),
    });
  });

  const updated = await prisma.user.findUniqueOrThrow({
    where: { id: targetUserId },
    select: {
      id: true,
      email: true,
      status: true,
      profile: { select: { displayName: true } },
      roles: { select: { role: { select: { code: true } } } },
    },
  });

  return {
    id: updated.id,
    name: updated.profile?.displayName ?? null,
    email: updated.email,
    status: updated.status,
    roles: updated.roles.map(({ role }) => role.code),
  };
}
