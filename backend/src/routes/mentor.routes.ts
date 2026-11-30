import { Router } from "express";
import { AppRoleCode } from "../generated/prisma/enums.js";
import { authenticate } from "../middlewares/authenticate.js";
import { authorizeRoles } from "../middlewares/authorize-roles.js";
import { getMentorProfileByUserId, listMentors, upsertMentorProfile } from "../services/mentor.service.js";
import {
  listMentorsSchema,
  mentorProfileSchema,
  targetUserIdSchema,
  updateMentorProfileSchema,
} from "../validators/talent.validator.js";

export const mentorRouter = Router();

mentorRouter.use(authenticate);

mentorRouter.post("/profile", authorizeRoles(AppRoleCode.FACULTY_MENTOR), async (request, response, next) => {
  try {
    const input = mentorProfileSchema.parse(request.body);
    const data = await upsertMentorProfile(request.auth!.userId, input);
    response.status(201).json({ data });
  } catch (error) { next(error); }
});

mentorRouter.get("/profile", authorizeRoles(AppRoleCode.FACULTY_MENTOR), async (request, response, next) => {
  try {
    const data = await getMentorProfileByUserId(request.auth!.userId, true);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

mentorRouter.patch("/profile", authorizeRoles(AppRoleCode.FACULTY_MENTOR), async (request, response, next) => {
  try {
    const input = updateMentorProfileSchema.parse(request.body);
    const data = await upsertMentorProfile(request.auth!.userId, input);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

mentorRouter.get("/", async (request, response, next) => {
  try {
    const query = listMentorsSchema.parse(request.query);
    const result = await listMentors(query);
    response.status(200).json(result);
  } catch (error) { next(error); }
});

mentorRouter.get("/:id", async (request, response, next) => {
  try {
    const { id } = targetUserIdSchema.parse(request.params);
    const includePrivate = id === request.auth!.userId || request.auth!.roles.includes(AppRoleCode.PLATFORM_ADMIN);
    const data = await getMentorProfileByUserId(id, includePrivate);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});
