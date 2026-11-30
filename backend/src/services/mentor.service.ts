import { AppRoleCode, UniversityMembershipRole } from "../generated/prisma/enums.js";
import { getPrisma } from "../config/database.js";
import {
  parseStructuredBio,
  serializeStructuredBio,
  type StructuredBio,
  TalentNotFoundError,
  validateUniversityAndDepartment,
} from "./student.service.js";

export async function getMentorProfileByUserId(userId: string, includePrivate: boolean) {
  const user = await getPrisma().user.findFirst({
    where: {
      id: userId,
      roles: { some: { role: { code: AppRoleCode.FACULTY_MENTOR } } },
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
      mentoredTeams: {
        include: {
          team: {
            select: {
              id: true,
              name: true,
              status: true,
              university: { select: { id: true, name: true } },
              challenge: { select: { id: true, title: true, status: true } },
            },
          },
        },
      },
    },
  });

  if (!user) throw new TalentNotFoundError("Faculty mentor profile not found.");
  const bio = parseStructuredBio(user.profile?.bio);
  return {
    userId: user.id,
    ...(includePrivate && "email" in user ? { email: user.email } : {}),
    displayName: user.profile?.displayName ?? null,
    websiteUrl: user.profile?.websiteUrl ?? null,
    designation: bio.designation ?? null,
    expertiseAreas: bio.expertiseAreas ?? [],
    researchInterests: bio.researchInterests ?? [],
    experience: bio.experience ?? null,
    qualifications: bio.qualifications ?? null,
    availability: bio.availability ?? "AVAILABLE",
    universityMemberships: user.universityMemberships,
    mentoredTeams: user.mentoredTeams,
  };
}

export async function upsertMentorProfile(
  userId: string,
  input: {
    displayName?: string | undefined;
    designation?: string | undefined;
    universityId?: string | undefined;
    departmentId?: string | undefined;
    expertiseAreas?: string[] | undefined;
    researchInterests?: string[] | undefined;
    experience?: string | undefined;
    qualifications?: string | undefined;
    availability?: "AVAILABLE" | "LIMITED" | "UNAVAILABLE" | undefined;
    websiteUrl?: string | undefined;
  },
) {
  await validateUniversityAndDepartment(input.universityId, input.departmentId);
  const db = getPrisma();
  const existingProfile = await db.userProfile.findUnique({ where: { userId } });
  const prev = parseStructuredBio(existingProfile?.bio);

  const nextBio: StructuredBio = {
    ...prev,
    kind: "MENTOR",
    ...(input.designation !== undefined ? { designation: input.designation } : {}),
    ...(input.expertiseAreas !== undefined ? { expertiseAreas: input.expertiseAreas } : {}),
    ...(input.researchInterests !== undefined ? { researchInterests: input.researchInterests } : {}),
    ...(input.experience !== undefined ? { experience: input.experience } : {}),
    ...(input.qualifications !== undefined ? { qualifications: input.qualifications } : {}),
    ...(input.availability !== undefined ? { availability: input.availability } : {}),
  };

  await db.userProfile.upsert({
    where: { userId },
    create: {
      userId,
      displayName: input.displayName ?? "Faculty Mentor",
      bio: serializeStructuredBio(nextBio),
      ...(input.websiteUrl !== undefined ? { websiteUrl: input.websiteUrl } : {}),
    },
    update: {
      ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
      bio: serializeStructuredBio(nextBio),
      ...(input.websiteUrl !== undefined ? { websiteUrl: input.websiteUrl } : {}),
    },
  });

  if (input.universityId && input.departmentId) {
    const existingMembership = await db.universityMembership.findUnique({
      where: { userId_universityId: { userId, universityId: input.universityId } },
      select: { id: true, role: true },
    });
    if (existingMembership && existingMembership.role === UniversityMembershipRole.FACULTY) {
      await db.universityMembership.update({
        where: { id: existingMembership.id },
        data: { departmentId: input.departmentId },
      });
    }
  }

  return getMentorProfileByUserId(userId, true);
}

export async function listMentors(query: {
  page: number;
  pageSize: number;
  search?: string | undefined;
  universityId?: string | undefined;
  departmentId?: string | undefined;
  expertise?: string | undefined;
}) {
  const db = getPrisma();
  const users = await db.user.findMany({
    where: {
      roles: { some: { role: { code: AppRoleCode.FACULTY_MENTOR } } },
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
      _count: { select: { mentoredTeams: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const mapped = users
    .map((u) => {
      const bio = parseStructuredBio(u.profile?.bio);
      return {
        userId: u.id,
        displayName: u.profile?.displayName ?? "Faculty Mentor",
        designation: bio.designation ?? null,
        expertiseAreas: bio.expertiseAreas ?? [],
        researchInterests: bio.researchInterests ?? [],
        availability: bio.availability ?? "AVAILABLE",
        websiteUrl: u.profile?.websiteUrl ?? null,
        universityMemberships: u.universityMemberships,
        mentoredTeamCount: u._count.mentoredTeams,
      };
    })
    .filter((m) => {
      if (query.expertise) {
        const needle = query.expertise.toLowerCase();
        const inBio = m.expertiseAreas.some((e) => e.toLowerCase().includes(needle)) ||
          m.researchInterests.some((r) => r.toLowerCase().includes(needle));
        if (!inBio) return false;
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
