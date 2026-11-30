import { Prisma } from "../generated/prisma/client.js";
import { AppRoleCode, UniversityMembershipRole } from "../generated/prisma/enums.js";
import { getPrisma } from "../config/database.js";
import type {
  CreateMembershipInput,
  CreateUniversityInput,
  ListUniversitiesInput,
  UpdateCatalogItemInput,
  UpdateMembershipInput,
  UpdateUniversityInput,
  UpsertCatalogItemInput,
} from "../validators/university.validator.js";

export class UniversityNotFoundError extends Error {
  constructor(message = "University or record not found.") {
    super(message);
  }
}

export class UniversityConflictError extends Error {
  constructor(message: string) {
    super(message);
  }
}

export class UniversityForbiddenError extends Error {
  constructor(message = "You do not have permission to manage this university.") {
    super(message);
  }
}

export class UniversityBadRequestError extends Error {
  constructor(message: string) {
    super(message);
  }
}

function toSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 180);
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

export async function canManageUniversity(
  universityId: string,
  userId: string,
  roles: AppRoleCode[],
): Promise<boolean> {
  if (roles.includes(AppRoleCode.PLATFORM_ADMIN)) {
    return true;
  }
  if (!roles.includes(AppRoleCode.UNIVERSITY_ADMIN)) {
    return false;
  }
  const membership = await getPrisma().universityMembership.findFirst({
    where: {
      universityId,
      userId,
      role: UniversityMembershipRole.ADMINISTRATOR,
      leftAt: null,
    },
    select: { id: true },
  });
  return Boolean(membership);
}

export async function assertCanManageUniversity(
  universityId: string,
  userId: string,
  roles: AppRoleCode[],
): Promise<void> {
  const existing = await getPrisma().university.findUnique({
    where: { id: universityId },
    select: { id: true },
  });
  if (!existing) throw new UniversityNotFoundError("University not found.");
  const allowed = await canManageUniversity(universityId, userId, roles);
  if (!allowed) throw new UniversityForbiddenError();
}

export async function createUniversity(input: CreateUniversityInput) {
  const db = getPrisma();
  const slug = input.slug ?? toSlug(input.name);
  if (!slug) throw new UniversityBadRequestError("Unable to derive a valid university slug.");

  let adminUser: { id: string } | null = null;
  if (input.adminEmail) {
    adminUser = await db.user.findUnique({
      where: { email: input.adminEmail },
      select: { id: true },
    });
    if (!adminUser) {
      throw new UniversityBadRequestError("Initial administrator account was not found.");
    }
  }

  try {
    return await db.$transaction(async (tx) => {
      const university = await tx.university.create({
        data: {
          name: input.name,
          slug,
          country: input.country,
          isActive: input.isActive,
          ...(input.acronym !== undefined ? { acronym: input.acronym } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.websiteUrl !== undefined ? { websiteUrl: input.websiteUrl } : {}),
          ...(input.region !== undefined ? { region: input.region } : {}),
        },
      });

      if (adminUser) {
        await tx.universityMembership.create({
          data: {
            universityId: university.id,
            userId: adminUser.id,
            role: UniversityMembershipRole.ADMINISTRATOR,
            title: "University Administrator",
            isPrimary: true,
          },
        });
        const uniAdminRole = await tx.role.findUnique({
          where: { code: AppRoleCode.UNIVERSITY_ADMIN },
          select: { id: true },
        });
        if (uniAdminRole) {
          await tx.userRole.upsert({
            where: { userId_roleId: { userId: adminUser.id, roleId: uniAdminRole.id } },
            create: { userId: adminUser.id, roleId: uniAdminRole.id },
            update: {},
          });
        }
      }

      return university;
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new UniversityConflictError("A university with this slug already exists.");
    }
    throw error;
  }
}

export async function listUniversities(query: ListUniversitiesInput) {
  const db = getPrisma();
  const where: Prisma.UniversityWhereInput = {
    ...(query.isActive === "all" ? {} : { isActive: query.isActive === "true" }),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: "insensitive" } },
            { acronym: { contains: query.search, mode: "insensitive" } },
            { description: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(query.location
      ? {
          OR: [
            { country: { contains: query.location, mode: "insensitive" } },
            { region: { contains: query.location, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(query.department
      ? { departments: { some: { name: { contains: query.department, mode: "insensitive" } } } }
      : {}),
    ...(query.expertise
      ? { expertise: { some: { name: { contains: query.expertise, mode: "insensitive" } } } }
      : {}),
  };

  const orderBy: Prisma.UniversityOrderByWithRelationInput =
    query.sort === "name_desc"
      ? { name: "desc" }
      : query.sort === "newest"
        ? { createdAt: "desc" }
        : { name: "asc" };

  const [total, data] = await Promise.all([
    db.university.count({ where }),
    db.university.findMany({
      where,
      orderBy,
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: {
        departments: { select: { id: true, name: true }, orderBy: { name: "asc" } },
        expertise: { select: { id: true, name: true }, orderBy: { name: "asc" } },
        _count: { select: { memberships: { where: { leftAt: null } }, teams: true } },
      },
    }),
  ]);

  return {
    data,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      pages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function getUniversityDetail(universityId: string, userId: string, roles: AppRoleCode[]) {
  const db = getPrisma();
  const isManager = await canManageUniversity(universityId, userId, roles);
  const university = await db.university.findUnique({
    where: { id: universityId },
    include: {
      departments: { orderBy: { name: "asc" } },
      expertise: { orderBy: { name: "asc" } },
      memberships: {
        where: isManager ? {} : { leftAt: null },
        orderBy: [{ isPrimary: "desc" }, { joinedAt: "asc" }],
        include: {
          department: { select: { id: true, name: true } },
          user: {
            select: {
              id: true,
              ...(isManager ? { email: true } : {}),
              profile: { select: { displayName: true } },
            },
          },
        },
      },
      aiMatches: {
        orderBy: { score: "desc" },
        take: 10,
        include: {
          challenge: { select: { id: true, title: true, status: true, priority: true } },
        },
      },
    },
  });

  if (!university) throw new UniversityNotFoundError("University not found.");
  return { ...university, canManage: isManager };
}

export async function updateUniversity(
  universityId: string,
  userId: string,
  roles: AppRoleCode[],
  input: UpdateUniversityInput,
) {
  await assertCanManageUniversity(universityId, userId, roles);
  if (input.isActive !== undefined && !roles.includes(AppRoleCode.PLATFORM_ADMIN)) {
    throw new UniversityForbiddenError("Only platform administrators may activate or deactivate a university.");
  }

  return getPrisma().university.update({
    where: { id: universityId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.acronym !== undefined ? { acronym: input.acronym } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.websiteUrl !== undefined ? { websiteUrl: input.websiteUrl } : {}),
      ...(input.country !== undefined ? { country: input.country } : {}),
      ...(input.region !== undefined ? { region: input.region } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });
}

export async function listDepartments(universityId: string) {
  const uni = await getPrisma().university.findUnique({ where: { id: universityId }, select: { id: true } });
  if (!uni) throw new UniversityNotFoundError("University not found.");
  return getPrisma().universityDepartment.findMany({ where: { universityId }, orderBy: { name: "asc" } });
}

export async function createDepartment(
  universityId: string,
  userId: string,
  roles: AppRoleCode[],
  input: UpsertCatalogItemInput,
) {
  await assertCanManageUniversity(universityId, userId, roles);
  try {
    return await getPrisma().universityDepartment.create({
      data: {
        universityId,
        name: input.name,
        ...(input.description !== undefined ? { description: input.description } : {}),
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new UniversityConflictError("Department already exists for this university.");
    throw error;
  }
}

export async function updateDepartment(
  universityId: string,
  departmentId: string,
  userId: string,
  roles: AppRoleCode[],
  input: UpdateCatalogItemInput,
) {
  await assertCanManageUniversity(universityId, userId, roles);
  const existing = await getPrisma().universityDepartment.findFirst({
    where: { id: departmentId, universityId },
    select: { id: true },
  });
  if (!existing) throw new UniversityNotFoundError("Department not found.");
  try {
    return await getPrisma().universityDepartment.update({
      where: { id: departmentId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new UniversityConflictError("Department name already exists for this university.");
    throw error;
  }
}

export async function deleteDepartment(
  universityId: string,
  departmentId: string,
  userId: string,
  roles: AppRoleCode[],
) {
  await assertCanManageUniversity(universityId, userId, roles);
  const existing = await getPrisma().universityDepartment.findFirst({
    where: { id: departmentId, universityId },
    select: { id: true },
  });
  if (!existing) throw new UniversityNotFoundError("Department not found.");
  await getPrisma().universityDepartment.delete({ where: { id: departmentId } });
}

export async function listExpertise(universityId: string) {
  const uni = await getPrisma().university.findUnique({ where: { id: universityId }, select: { id: true } });
  if (!uni) throw new UniversityNotFoundError("University not found.");
  return getPrisma().universityExpertise.findMany({ where: { universityId }, orderBy: { name: "asc" } });
}

export async function createExpertise(
  universityId: string,
  userId: string,
  roles: AppRoleCode[],
  input: UpsertCatalogItemInput,
) {
  await assertCanManageUniversity(universityId, userId, roles);
  try {
    return await getPrisma().universityExpertise.create({
      data: {
        universityId,
        name: input.name,
        ...(input.description !== undefined ? { description: input.description } : {}),
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new UniversityConflictError("Expertise area already exists for this university.");
    throw error;
  }
}

export async function updateExpertise(
  universityId: string,
  expertiseId: string,
  userId: string,
  roles: AppRoleCode[],
  input: UpdateCatalogItemInput,
) {
  await assertCanManageUniversity(universityId, userId, roles);
  const existing = await getPrisma().universityExpertise.findFirst({
    where: { id: expertiseId, universityId },
    select: { id: true },
  });
  if (!existing) throw new UniversityNotFoundError("Expertise area not found.");
  try {
    return await getPrisma().universityExpertise.update({
      where: { id: expertiseId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new UniversityConflictError("Expertise area already exists for this university.");
    throw error;
  }
}

export async function deleteExpertise(
  universityId: string,
  expertiseId: string,
  userId: string,
  roles: AppRoleCode[],
) {
  await assertCanManageUniversity(universityId, userId, roles);
  const existing = await getPrisma().universityExpertise.findFirst({
    where: { id: expertiseId, universityId },
    select: { id: true },
  });
  if (!existing) throw new UniversityNotFoundError("Expertise area not found.");
  await getPrisma().universityExpertise.delete({ where: { id: expertiseId } });
}

export async function listMemberships(universityId: string, userId: string, roles: AppRoleCode[]) {
  const isManager = await canManageUniversity(universityId, userId, roles);
  const uni = await getPrisma().university.findUnique({ where: { id: universityId }, select: { id: true } });
  if (!uni) throw new UniversityNotFoundError("University not found.");

  return getPrisma().universityMembership.findMany({
    where: { universityId, ...(isManager ? {} : { leftAt: null }) },
    orderBy: [{ isPrimary: "desc" }, { joinedAt: "asc" }],
    include: {
      department: { select: { id: true, name: true } },
      user: {
        select: {
          id: true,
          ...(isManager ? { email: true } : {}),
          profile: { select: { displayName: true } },
        },
      },
    },
  });
}

export async function addMembership(
  universityId: string,
  actorId: string,
  roles: AppRoleCode[],
  input: CreateMembershipInput,
) {
  await assertCanManageUniversity(universityId, actorId, roles);
  const db = getPrisma();

  const targetUser = await db.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (!targetUser) throw new UniversityBadRequestError("User account with this email was not found.");

  if (input.departmentId) {
    const dept = await db.universityDepartment.findFirst({
      where: { id: input.departmentId, universityId },
      select: { id: true },
    });
    if (!dept) {
      throw new UniversityBadRequestError("Department must belong to the same university.");
    }
  }

  try {
    return await db.universityMembership.create({
      data: {
        universityId,
        userId: targetUser.id,
        role: input.role as UniversityMembershipRole,
        isPrimary: input.isPrimary,
        ...(input.departmentId !== undefined ? { departmentId: input.departmentId } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
      },
      include: {
        department: { select: { id: true, name: true } },
        user: { select: { id: true, email: true, profile: { select: { displayName: true } } } },
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new UniversityConflictError("This user already has a membership at this university.");
    }
    throw error;
  }
}

export async function updateMembership(
  universityId: string,
  membershipId: string,
  actorId: string,
  roles: AppRoleCode[],
  input: UpdateMembershipInput,
) {
  await assertCanManageUniversity(universityId, actorId, roles);
  const db = getPrisma();
  const existing = await db.universityMembership.findFirst({
    where: { id: membershipId, universityId },
    select: { id: true },
  });
  if (!existing) throw new UniversityNotFoundError("Membership not found.");

  if (input.departmentId) {
    const dept = await db.universityDepartment.findFirst({
      where: { id: input.departmentId, universityId },
      select: { id: true },
    });
    if (!dept) {
      throw new UniversityBadRequestError("Department must belong to the same university.");
    }
  }

  return db.universityMembership.update({
    where: { id: membershipId },
    data: {
      ...(input.role !== undefined ? { role: input.role as UniversityMembershipRole } : {}),
      ...(input.departmentId !== undefined ? { departmentId: input.departmentId } : {}),
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.isPrimary !== undefined ? { isPrimary: input.isPrimary } : {}),
      ...(input.active !== undefined ? { leftAt: input.active ? null : new Date() } : {}),
    },
    include: {
      department: { select: { id: true, name: true } },
      user: { select: { id: true, email: true, profile: { select: { displayName: true } } } },
    },
  });
}

export async function removeMembership(
  universityId: string,
  membershipId: string,
  actorId: string,
  roles: AppRoleCode[],
) {
  await assertCanManageUniversity(universityId, actorId, roles);
  const existing = await getPrisma().universityMembership.findFirst({
    where: { id: membershipId, universityId },
    select: { id: true },
  });
  if (!existing) throw new UniversityNotFoundError("Membership not found.");
  await getPrisma().universityMembership.delete({ where: { id: membershipId } });
}
