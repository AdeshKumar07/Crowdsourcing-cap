import { Router } from "express";
import { AppRoleCode } from "../generated/prisma/enums.js";
import { authenticate } from "../middlewares/authenticate.js";
import { authorizeRoles } from "../middlewares/authorize-roles.js";
import {
  approveTeamMember,
  approveTeamMentor,
  createTeam,
  getTeamDetail,
  inviteToTeam,
  listTeamMembers,
  listTeamMentors,
  listTeams,
  removeTeamMember,
  removeTeamMentor,
  requestJoinTeam,
  requestTeamMentor,
} from "../services/team.service.js";
import {
  createTeamSchema,
  inviteMemberSchema,
  listTeamsSchema,
  mentorRequestSchema,
  teamIdSchema,
  teamMemberParamsSchema,
  teamMentorParamsSchema,
} from "../validators/team.validator.js";

export const teamRouter = Router();

teamRouter.use(authenticate);

teamRouter.get("/", async (request, response, next) => {
  try {
    const query = listTeamsSchema.parse(request.query);
    const result = await listTeams(query);
    response.status(200).json(result);
  } catch (error) { next(error); }
});

teamRouter.post("/", async (request, response, next) => {
  try {
    const input = createTeamSchema.parse(request.body);
    const data = await createTeam(request.auth!.userId, request.auth!.roles, input);
    response.status(201).json({ data });
  } catch (error) { next(error); }
});

teamRouter.get("/:id", async (request, response, next) => {
  try {
    const { id } = teamIdSchema.parse(request.params);
    const data = await getTeamDetail(id);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

teamRouter.post("/:id/join-request", authorizeRoles(AppRoleCode.STUDENT), async (request, response, next) => {
  try {
    const { id } = teamIdSchema.parse(request.params);
    const data = await requestJoinTeam(id, request.auth!.userId);
    response.status(202).json({ data });
  } catch (error) { next(error); }
});

teamRouter.get("/:id/members", async (request, response, next) => {
  try {
    const { id } = teamIdSchema.parse(request.params);
    const data = await listTeamMembers(id);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

teamRouter.post("/:id/invitations", async (request, response, next) => {
  try {
    const { id } = teamIdSchema.parse(request.params);
    const { email } = inviteMemberSchema.parse(request.body);
    const data = await inviteToTeam(id, request.auth!.userId, request.auth!.roles, email);
    response.status(202).json({ data });
  } catch (error) { next(error); }
});

teamRouter.post("/:id/members/:memberId/approve", async (request, response, next) => {
  try {
    const { id, memberId } = teamMemberParamsSchema.parse(request.params);
    const data = await approveTeamMember(id, memberId, request.auth!.userId, request.auth!.roles);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

teamRouter.delete("/:id/members/:memberId", async (request, response, next) => {
  try {
    const { id, memberId } = teamMemberParamsSchema.parse(request.params);
    await removeTeamMember(id, memberId, request.auth!.userId, request.auth!.roles);
    response.status(204).end();
  } catch (error) { next(error); }
});

teamRouter.get("/:id/mentors", async (request, response, next) => {
  try {
    const { id } = teamIdSchema.parse(request.params);
    const data = await listTeamMentors(id);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

teamRouter.post("/:id/mentor-requests", async (request, response, next) => {
  try {
    const { id } = teamIdSchema.parse(request.params);
    const input = mentorRequestSchema.parse(request.body);
    const data = await requestTeamMentor(id, request.auth!.userId, request.auth!.roles, input);
    response.status(202).json({ data });
  } catch (error) { next(error); }
});

teamRouter.post("/:id/mentors/:mentorId/approve", async (request, response, next) => {
  try {
    const { id, mentorId } = teamMentorParamsSchema.parse(request.params);
    const data = await approveTeamMentor(id, mentorId, request.auth!.userId, request.auth!.roles);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

teamRouter.delete("/:id/mentors/:mentorId", async (request, response, next) => {
  try {
    const { id, mentorId } = teamMentorParamsSchema.parse(request.params);
    await removeTeamMentor(id, mentorId, request.auth!.userId, request.auth!.roles);
    response.status(204).end();
  } catch (error) { next(error); }
});
