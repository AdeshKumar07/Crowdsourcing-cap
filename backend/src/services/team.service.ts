import { Prisma } from "../generated/prisma/client.js";
import {
  AppRoleCode,
  ChallengeStatus,
  NotificationType,
  TeamMemberRole,
  TeamStatus,
} from "../generated/prisma/enums.js";
import { getPrisma } from "../config/database.js";
import { canManageUniversity } from "./university.service.js";
import {
  TalentBadRequestError,
  TalentConflictError,
  TalentForbiddenError,
  TalentNotFoundError,
} from "./student.service.js";

const MAX_TEAM_CAPACITY = 8;

async function isTeamLeadOrAdmin(teamId: string, universityId: string, userId: string, roles: AppRoleCode[]) {
  if (await canManageUniversity(universityId, userId, roles)) return true;
  const lead = await getPrisma().teamMember.findFirst({
    where: { teamId, userId, role: TeamMemberRole.LEAD, leftAt: null },
    select: { userId: true },
  });
  return Boolean(lead);
}

export async function listTeams(query: {
  page: number;
  pageSize: number;
  search?: string | undefined;
  universityId?: string | undefined;
  challengeId?: string | undefined;
  status?: TeamStatus | undefined;
}) {
  const db = getPrisma();
  const where: Prisma.ProjectTeamWhereInput = {
    ...(query.universityId ? { universityId: query.universityId } : {}),
    ...(query.challengeId ? { challengeId: query.challengeId } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: "insensitive" } },
            { description: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [total, data] = await Promise.all([
    db.projectTeam.count({ where }),
    db.projectTeam.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: {
        university: { select: { id: true, name: true, acronym: true } },
        challenge: { select: { id: true, title: true, status: true } },
        _count: { select: { members: { where: { leftAt: null } }, mentors: true } },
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

export async function createTeam(
  actorId: string,
  roles: AppRoleCode[],
  input: { name: string; universityId: string; challengeId?: string | undefined; description?: string | undefined },
) {
  const db = getPrisma();
  const uni = await db.university.findUnique({ where: { id: input.universityId, isActive: true }, select: { id: true } });
  if (!uni) throw new TalentBadRequestError("Active university not found.");

  const isAdmin = await canManageUniversity(input.universityId, actorId, roles);
  if (!isAdmin) {
    const member = await db.universityMembership.findFirst({
      where: { universityId: input.universityId, userId: actorId, leftAt: null },
      select: { id: true },
    });
    if (!member) {
      throw new TalentForbiddenError("You must belong to this university to create a team.");
    }
  }

  if (input.challengeId) {
    const challenge = await db.challenge.findUnique({
      where: { id: input.challengeId },
      select: { id: true, status: true },
    });
    if (!challenge || (challenge.status !== ChallengeStatus.APPROVED && challenge.status !== ChallengeStatus.IN_PROGRESS)) {
      throw new TalentBadRequestError("Teams can only be linked to APPROVED or IN_PROGRESS challenges.");
    }
  }

  try {
    return await db.$transaction(async (tx) => {
      const team = await tx.projectTeam.create({
        data: {
          name: input.name,
          universityId: input.universityId,
          status: TeamStatus.FORMING,
          ...(input.challengeId !== undefined ? { challengeId: input.challengeId } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
        },
      });
      if (roles.includes(AppRoleCode.STUDENT)) {
        await tx.teamMember.create({
          data: { teamId: team.id, userId: actorId, role: TeamMemberRole.LEAD },
        });
      }
      return team;
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      throw new TalentConflictError("A team with this name already exists at this university.");
    }
    throw error;
  }
}

export async function getTeamDetail(teamId: string) {
  const team = await getPrisma().projectTeam.findUnique({
    where: { id: teamId },
    include: {
      university: { select: { id: true, name: true, acronym: true, country: true } },
      challenge: { select: { id: true, title: true, status: true, priority: true } },
      members: {
        where: { leftAt: null },
        orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
        include: {
          user: { select: { id: true, profile: { select: { displayName: true } } } },
        },
      },
      mentors: {
        orderBy: { assignedAt: "asc" },
        include: {
          mentor: { select: { id: true, profile: { select: { displayName: true } } } },
        },
      },
    },
  });
  if (!team) throw new TalentNotFoundError("Team not found.");
  return team;
}

export async function requestJoinTeam(teamId: string, studentUserId: string) {
  const db = getPrisma();
  const team = await db.projectTeam.findUnique({
    where: { id: teamId },
    include: {
      members: { where: { leftAt: null }, select: { userId: true, role: true } },
    },
  });
  if (!team) throw new TalentNotFoundError("Team not found.");
  if (team.status === TeamStatus.DISBANDED || team.status === TeamStatus.INACTIVE) {
    throw new TalentConflictError("This team is not accepting new members.");
  }
  if (team.members.some((m) => m.userId === studentUserId)) {
    throw new TalentConflictError("You are already a member of this team.");
  }
  if (team.members.length >= MAX_TEAM_CAPACITY) {
    throw new TalentConflictError(`Team has reached its maximum capacity of ${MAX_TEAM_CAPACITY} members.`);
  }

  const uniMembership = await db.universityMembership.findFirst({
    where: { universityId: team.universityId, userId: studentUserId, leftAt: null },
    select: { id: true },
  });
  if (!uniMembership) {
    throw new TalentForbiddenError("You must be an active member of the team's university to request joining.");
  }

  const leads = team.members.filter((m) => m.role === TeamMemberRole.LEAD).map((m) => m.userId);
  const recipients = leads.length
    ? leads
    : (
        await db.universityMembership.findMany({
          where: { universityId: team.universityId, leftAt: null },
          select: { userId: true },
          take: 3,
        })
      ).map((u) => u.userId);

  if (recipients.length) {
    await db.notification.createMany({
      data: recipients.map((uid) => ({
        userId: uid,
        type: NotificationType.TEAM_INVITATION,
        title: `Join request for ${team.name}`,
        body: "A student requested to join your team.",
        data: { kind: "TEAM_JOIN_REQUEST", teamId: team.id, requesterId: studentUserId, status: "PENDING" },
      })),
    });
  }

  return { teamId: team.id, requesterId: studentUserId, status: "PENDING_APPROVAL" };
}

export async function listTeamMembers(teamId: string) {
  const team = await getPrisma().projectTeam.findUnique({ where: { id: teamId }, select: { id: true } });
  if (!team) throw new TalentNotFoundError("Team not found.");
  return getPrisma().teamMember.findMany({
    where: { teamId },
    orderBy: [{ leftAt: "asc" }, { role: "asc" }, { joinedAt: "asc" }],
    include: {
      user: { select: { id: true, profile: { select: { displayName: true } } } },
    },
  });
}

export async function inviteToTeam(teamId: string, actorId: string, roles: AppRoleCode[], email: string) {
  const db = getPrisma();
  const team = await db.projectTeam.findUnique({ where: { id: teamId }, select: { id: true, name: true, universityId: true } });
  if (!team) throw new TalentNotFoundError("Team not found.");
  if (!(await isTeamLeadOrAdmin(team.id, team.universityId, actorId, roles))) {
    throw new TalentForbiddenError("Only team leads or university administrators may invite members.");
  }

  const targetUser = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (!targetUser) throw new TalentBadRequestError("User account with this email was not found.");

  await db.notification.create({
    data: {
      userId: targetUser.id,
      type: NotificationType.TEAM_INVITATION,
      title: `Invitation to join ${team.name}`,
      body: "You have been invited to join a project team.",
      data: { kind: "TEAM_INVITATION", teamId: team.id, invitedById: actorId, status: "PENDING" },
    },
  });

  return { teamId: team.id, invitedUserId: targetUser.id, status: "INVITED" };
}

export async function approveTeamMember(teamId: string, memberUserId: string, actorId: string, roles: AppRoleCode[]) {
  const db = getPrisma();
  const team = await db.projectTeam.findUnique({
    where: { id: teamId },
    include: { members: { where: { leftAt: null }, select: { userId: true } } },
  });
  if (!team) throw new TalentNotFoundError("Team not found.");
  if (!(await isTeamLeadOrAdmin(team.id, team.universityId, actorId, roles))) {
    throw new TalentForbiddenError("Only team leads or university administrators may approve members.");
  }
  if (team.members.length >= MAX_TEAM_CAPACITY) {
    throw new TalentConflictError(`Team has reached its maximum capacity of ${MAX_TEAM_CAPACITY} members.`);
  }

  const target = await db.user.findUnique({ where: { id: memberUserId }, select: { id: true } });
  if (!target) throw new TalentBadRequestError("Target student account was not found.");

  const existing = await db.teamMember.findUnique({
    where: { teamId_userId: { teamId, userId: memberUserId } },
    select: { leftAt: true },
  });
  if (existing && !existing.leftAt) {
    throw new TalentConflictError("User is already an active member of this team.");
  }

  return db.$transaction(async (tx) => {
    const member = await tx.teamMember.upsert({
      where: { teamId_userId: { teamId, userId: memberUserId } },
      create: { teamId, userId: memberUserId, role: TeamMemberRole.MEMBER },
      update: { leftAt: null, joinedAt: new Date(), role: TeamMemberRole.MEMBER },
      include: { user: { select: { id: true, profile: { select: { displayName: true } } } } },
    });
    await tx.notification.create({
      data: {
        userId: memberUserId,
        type: NotificationType.TEAM_INVITATION,
        title: `Approved for ${team.name}`,
        body: "Your team membership has been approved.",
        data: { kind: "TEAM_MEMBERSHIP_APPROVED", teamId: team.id },
      },
    });
    return member;
  });
}

export async function removeTeamMember(teamId: string, memberUserId: string, actorId: string, roles: AppRoleCode[]) {
  const db = getPrisma();
  const team = await db.projectTeam.findUnique({ where: { id: teamId }, select: { id: true, universityId: true } });
  if (!team) throw new TalentNotFoundError("Team not found.");

  const isSelf = actorId === memberUserId;
  if (!isSelf && !(await isTeamLeadOrAdmin(team.id, team.universityId, actorId, roles))) {
    throw new TalentForbiddenError("You do not have permission to remove this team member.");
  }

  const existing = await db.teamMember.findUnique({
    where: { teamId_userId: { teamId, userId: memberUserId } },
    select: { leftAt: true },
  });
  if (!existing || existing.leftAt) throw new TalentNotFoundError("Active team membership not found.");

  await db.teamMember.update({
    where: { teamId_userId: { teamId, userId: memberUserId } },
    data: { leftAt: new Date() },
  });
}

export async function listTeamMentors(teamId: string) {
  const team = await getPrisma().projectTeam.findUnique({ where: { id: teamId }, select: { id: true } });
  if (!team) throw new TalentNotFoundError("Team not found.");
  return getPrisma().teamMentor.findMany({
    where: { teamId },
    orderBy: { assignedAt: "asc" },
    include: {
      mentor: { select: { id: true, profile: { select: { displayName: true } } } },
    },
  });
}

export async function requestTeamMentor(
  teamId: string,
  actorId: string,
  roles: AppRoleCode[],
  input: { mentorId: string; message?: string | undefined },
) {
  const db = getPrisma();
  const team = await db.projectTeam.findUnique({ where: { id: teamId }, select: { id: true, name: true, universityId: true } });
  if (!team) throw new TalentNotFoundError("Team not found.");
  if (!(await isTeamLeadOrAdmin(team.id, team.universityId, actorId, roles))) {
    throw new TalentForbiddenError("Only team leads or university administrators may request a mentor.");
  }

  const mentor = await db.user.findFirst({
    where: { id: input.mentorId, roles: { some: { role: { code: AppRoleCode.FACULTY_MENTOR } } } },
    select: { id: true },
  });
  if (!mentor) throw new TalentBadRequestError("Selected user is not a registered faculty mentor.");

  const existing = await db.teamMentor.findUnique({
    where: { teamId_mentorId: { teamId, mentorId: input.mentorId } },
  });
  if (existing) throw new TalentConflictError("This mentor is already assigned to the team.");

  await db.notification.create({
    data: {
      userId: input.mentorId,
      type: NotificationType.TEAM_INVITATION,
      title: `Mentorship request from ${team.name}`,
      body: input.message ?? "A project team has requested your mentorship.",
      data: { kind: "MENTOR_REQUEST", teamId: team.id, requesterId: actorId, status: "PENDING" },
    },
  });

  return { teamId: team.id, mentorId: input.mentorId, status: "PENDING_MENTOR_APPROVAL" };
}

export async function approveTeamMentor(teamId: string, mentorId: string, actorId: string, roles: AppRoleCode[]) {
  const db = getPrisma();
  const team = await db.projectTeam.findUnique({ where: { id: teamId }, select: { id: true, name: true, universityId: true } });
  if (!team) throw new TalentNotFoundError("Team not found.");

  const isSelfMentor = actorId === mentorId && roles.includes(AppRoleCode.FACULTY_MENTOR);
  const isAdmin = await canManageUniversity(team.universityId, actorId, roles);
  if (!isSelfMentor && !isAdmin) {
    throw new TalentForbiddenError("Only the requested faculty mentor or a university administrator may approve mentorship.");
  }

  const mentor = await db.user.findFirst({
    where: { id: mentorId, roles: { some: { role: { code: AppRoleCode.FACULTY_MENTOR } } } },
    select: { id: true },
  });
  if (!mentor) throw new TalentBadRequestError("Selected user is not a registered faculty mentor.");

  const existing = await db.teamMentor.findUnique({
    where: { teamId_mentorId: { teamId, mentorId } },
  });
  if (existing) throw new TalentConflictError("Mentor is already assigned to this team.");

  return db.teamMentor.create({
    data: { teamId, mentorId },
    include: { mentor: { select: { id: true, profile: { select: { displayName: true } } } } },
  });
}

export async function removeTeamMentor(teamId: string, mentorId: string, actorId: string, roles: AppRoleCode[]) {
  const db = getPrisma();
  const team = await db.projectTeam.findUnique({ where: { id: teamId }, select: { id: true, universityId: true } });
  if (!team) throw new TalentNotFoundError("Team not found.");

  const isSelfMentor = actorId === mentorId;
  if (!isSelfMentor && !(await isTeamLeadOrAdmin(team.id, team.universityId, actorId, roles))) {
    throw new TalentForbiddenError("You do not have permission to remove this mentor.");
  }

  const existing = await db.teamMentor.findUnique({
    where: { teamId_mentorId: { teamId, mentorId } },
  });
  if (!existing) throw new TalentNotFoundError("Mentor assignment not found.");
  await db.teamMentor.delete({ where: { teamId_mentorId: { teamId, mentorId } } });
}
