import { AppRoleCode, NotificationType, UniversityMembershipRole } from "../generated/prisma/enums.js";
import { getPrisma } from "../config/database.js";

export class TalentNotFoundError extends Error {
  constructor(message = "Profile or record not found.") {
    super(message);
  }
}

export class TalentBadRequestError extends Error {
  constructor(message: string) {
    super(message);
  }
}

export class TalentConflictError extends Error {
  constructor(message: string) {
    super(message);
  }
}

export class TalentForbiddenError extends Error {
  constructor(message = "You do not have permission to perform this action.") {
    super(message);
  }
}

export type StructuredBio = {
  kind?: "STUDENT" | "MENTOR";
  enrollmentNumber?: string | null;
  academicYear?: string | null;
  degreeProgram?: string | null;
  skills?: string[];
  interests?: string[];
  experience?: string | null;
  designation?: string | null;
  expertiseAreas?: string[];
  researchInterests?: string[];
  qualifications?: string | null;
  availability?: string | null;
  summary?: string | null;
};

export function parseStructuredBio(raw: string | null | undefined): StructuredBio {
  if (!raw) return {};
  if (raw.trim().startsWith("{")) {
    try {
      const parsed = JSON.parse(raw) as StructuredBio;
      if (parsed && typeof parsed === "object") return parsed;
    } catch {
      // Fall back to plain summary
    }
  }
  return { summary: raw };
}

export function serializeStructuredBio(data: StructuredBio): string {
  return JSON.stringify(data);
}

export async function validateUniversityAndDepartment(universityId?: string, departmentId?: string) {
  if (!universityId && departmentId) {
    throw new TalentBadRequestError("universityId is required when specifying a departmentId.");
  }
  if (!universityId) return;
  const db = getPrisma();
  const uni = await db.university.findUnique({ where: { id: universityId }, select: { id: true, name: true } });
  if (!uni) throw new TalentBadRequestError("Selected university was not found.");
  if (departmentId) {
    const dept = await db.universityDepartment.findFirst({
      where: { id: departmentId, universityId },
      select: { id: true },
    });
    if (!dept) throw new TalentBadRequestError("Department must belong to the selected university.");
  }
}

export async function getStudentProfileByUserId(userId: string, includePrivate: boolean) {
  const user = await getPrisma().user.findFirst({
    where: {
      id: userId,
      roles: { some: { role: { code: AppRoleCode.STUDENT } } },
    },
    select: {
      id: true,
      ...(includePrivate ? { email: true } : {}),
      profile: true,
      universityMemberships: {
        where: { leftAt: null },
        include: {
          university: { select: { id: true, name: true, acronym: true, country: true } },
          department: { select: { id: true, name: true } },
        },
      },
      teamMemberships: {
        where: { leftAt: null },
        include: {
          team: {
            select: {
              id: true,
              name: true,
              status: true,
              challenge: { select: { id: true, title: true, status: true } },
            },
          },
        },
      },
    },
  });

  if (!user) throw new TalentNotFoundError("Student profile not found.");
  const bio = parseStructuredBio(user.profile?.bio);
  return {
    userId: user.id,
    ...(includePrivate && "email" in user ? { email: user.email } : {}),
    displayName: user.profile?.displayName ?? null,
    portfolioUrl: user.profile?.websiteUrl ?? null,
    city: user.profile?.city ?? null,
    region: user.profile?.region ?? null,
    country: user.profile?.country ?? null,
    ...(includePrivate ? { enrollmentNumber: bio.enrollmentNumber ?? null } : {}),
    academicYear: bio.academicYear ?? null,
    degreeProgram: bio.degreeProgram ?? null,
    skills: bio.skills ?? [],
    interests: bio.interests ?? [],
    experience: bio.experience ?? null,
    universityMemberships: user.universityMemberships,
    teamMemberships: user.teamMemberships,
  };
}

export async function upsertStudentProfile(
  userId: string,
  input: {
    displayName?: string | undefined;
    universityId?: string | undefined;
    departmentId?: string | undefined;
    enrollmentNumber?: string | undefined;
    academicYear?: string | undefined;
    degreeProgram?: string | undefined;
    skills?: string[] | undefined;
    interests?: string[] | undefined;
    experience?: string | undefined;
    portfolioUrl?: string | undefined;
    city?: string | undefined;
    region?: string | undefined;
    country?: string | undefined;
  },
) {
  await validateUniversityAndDepartment(input.universityId, input.departmentId);
  const db = getPrisma();
  const existingProfile = await db.userProfile.findUnique({ where: { userId } });
  const prev = parseStructuredBio(existingProfile?.bio);

  const nextBio: StructuredBio = {
    ...prev,
    kind: "STUDENT",
    ...(input.enrollmentNumber !== undefined ? { enrollmentNumber: input.enrollmentNumber } : {}),
    ...(input.academicYear !== undefined ? { academicYear: input.academicYear } : {}),
    ...(input.degreeProgram !== undefined ? { degreeProgram: input.degreeProgram } : {}),
    ...(input.skills !== undefined ? { skills: input.skills } : {}),
    ...(input.interests !== undefined ? { interests: input.interests } : {}),
    ...(input.experience !== undefined ? { experience: input.experience } : {}),
  };

  await db.userProfile.upsert({
    where: { userId },
    create: {
      userId,
      displayName: input.displayName ?? "Student",
      bio: serializeStructuredBio(nextBio),
      ...(input.portfolioUrl !== undefined ? { websiteUrl: input.portfolioUrl } : {}),
      ...(input.city !== undefined ? { city: input.city } : {}),
      ...(input.region !== undefined ? { region: input.region } : {}),
      ...(input.country !== undefined ? { country: input.country } : {}),
    },
    update: {
      ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
      bio: serializeStructuredBio(nextBio),
      ...(input.portfolioUrl !== undefined ? { websiteUrl: input.portfolioUrl } : {}),
      ...(input.city !== undefined ? { city: input.city } : {}),
      ...(input.region !== undefined ? { region: input.region } : {}),
      ...(input.country !== undefined ? { country: input.country } : {}),
    },
  });

  return getStudentProfileByUserId(userId, true);
}

export async function listStudents(query: {
  page: number;
  pageSize: number;
  search?: string | undefined;
  universityId?: string | undefined;
  departmentId?: string | undefined;
  skill?: string | undefined;
  academicYear?: string | undefined;
}) {
  const db = getPrisma();
  const users = await db.user.findMany({
    where: {
      roles: { some: { role: { code: AppRoleCode.STUDENT } } },
      ...(query.universityId || query.departmentId
        ? {
            universityMemberships: {
              some: {
                leftAt: null,
                ...(query.universityId ? { universityId: query.universityId } : {}),
                ...(query.departmentId ? { departmentId: query.departmentId } : {}),
              },
            },
          }
        : {}),
      ...(query.search
        ? {
            profile: {
              OR: [
                { displayName: { contains: query.search, mode: "insensitive" } },
                { bio: { contains: query.search, mode: "insensitive" } },
              ],
            },
          }
        : {}),
    },
    select: {
      id: true,
      profile: true,
      universityMemberships: {
        where: { leftAt: null },
        include: {
          university: { select: { id: true, name: true, acronym: true } },
          department: { select: { id: true, name: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const mapped = users
    .map((u) => {
      const bio = parseStructuredBio(u.profile?.bio);
      return {
        userId: u.id,
        displayName: u.profile?.displayName ?? "Student",
        academicYear: bio.academicYear ?? null,
        degreeProgram: bio.degreeProgram ?? null,
        skills: bio.skills ?? [],
        interests: bio.interests ?? [],
        portfolioUrl: u.profile?.websiteUrl ?? null,
        universityMemberships: u.universityMemberships,
      };
    })
    .filter((s) => {
      if (query.skill) {
        const needle = query.skill.toLowerCase();
        if (!s.skills.some((sk) => sk.toLowerCase().includes(needle))) return false;
      }
      if (query.academicYear) {
        if ((s.academicYear ?? "").toLowerCase() !== query.academicYear.toLowerCase()) return false;
      }
      return true;
    });

  const total = mapped.length;
  const start = (query.page - 1) * query.pageSize;
  return {
    data: mapped.slice(start, start + query.pageSize),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      pages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function requestStudentUniversityMembership(
  studentUserId: string,
  input: { universityId: string; departmentId?: string | undefined; title?: string | undefined },
) {
  await validateUniversityAndDepartment(input.universityId, input.departmentId);
  const db = getPrisma();

  const existing = await db.universityMembership.findUnique({
    where: { userId_universityId: { userId: studentUserId, universityId: input.universityId } },
    select: { id: true, leftAt: true },
  });
  if (existing && !existing.leftAt) {
    throw new TalentConflictError("You already have an active membership at this university.");
  }

  const admins = await db.universityMembership.findMany({
    where: {
      universityId: input.universityId,
      role: UniversityMembershipRole.ADMINISTRATOR,
      leftAt: null,
    },
    select: { userId: true },
  });

  if (admins.length) {
    await db.notification.createMany({
      data: admins.map((a) => ({
        userId: a.userId,
        type: NotificationType.SYSTEM,
        title: "Student university membership request",
        body: "A student requested membership at your university.",
        data: {
          kind: "UNIVERSITY_MEMBERSHIP_REQUEST",
          universityId: input.universityId,
          departmentId: input.departmentId ?? null,
          studentUserId,
          title: input.title ?? null,
          status: "PENDING",
        },
      })),
    });
  }

  return {
    universityId: input.universityId,
    departmentId: input.departmentId ?? null,
    status: "PENDING_APPROVAL",
    notifiedAdmins: admins.length,
  };
}
