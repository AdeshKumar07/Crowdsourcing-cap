import { Router } from "express";
import { AppRoleCode } from "../generated/prisma/enums.js";
import { authenticate } from "../middlewares/authenticate.js";
import { authorizeRoles } from "../middlewares/authorize-roles.js";
import {
  getStudentProfileByUserId,
  listStudents,
  requestStudentUniversityMembership,
  upsertStudentProfile,
} from "../services/student.service.js";
import {
  listStudentsSchema,
  studentMembershipRequestSchema,
  studentProfileSchema,
  targetUserIdSchema,
  updateStudentProfileSchema,
} from "../validators/talent.validator.js";

export const studentRouter = Router();

studentRouter.use(authenticate);

studentRouter.post("/profile", authorizeRoles(AppRoleCode.STUDENT), async (request, response, next) => {
  try {
    const input = studentProfileSchema.parse(request.body);
    const data = await upsertStudentProfile(request.auth!.userId, input);
    response.status(201).json({ data });
  } catch (error) { next(error); }
});

studentRouter.get("/profile", authorizeRoles(AppRoleCode.STUDENT), async (request, response, next) => {
  try {
    const data = await getStudentProfileByUserId(request.auth!.userId, true);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

studentRouter.patch("/profile", authorizeRoles(AppRoleCode.STUDENT), async (request, response, next) => {
  try {
    const input = updateStudentProfileSchema.parse(request.body);
    const data = await upsertStudentProfile(request.auth!.userId, input);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

studentRouter.post("/membership-request", authorizeRoles(AppRoleCode.STUDENT), async (request, response, next) => {
  try {
    const input = studentMembershipRequestSchema.parse(request.body);
    const data = await requestStudentUniversityMembership(request.auth!.userId, input);
    response.status(202).json({ data });
  } catch (error) { next(error); }
});

studentRouter.get("/", async (request, response, next) => {
  try {
    const query = listStudentsSchema.parse(request.query);
    const result = await listStudents(query);
    response.status(200).json(result);
  } catch (error) { next(error); }
});

studentRouter.get("/:id", async (request, response, next) => {
  try {
    const { id } = targetUserIdSchema.parse(request.params);
    const includePrivate = id === request.auth!.userId || request.auth!.roles.includes(AppRoleCode.PLATFORM_ADMIN);
    const data = await getStudentProfileByUserId(id, includePrivate);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});
