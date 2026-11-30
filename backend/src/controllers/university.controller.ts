import type { Request, Response } from "express";
import {
  addMembership,
  createDepartment,
  createExpertise,
  createUniversity,
  deleteDepartment,
  deleteExpertise,
  getUniversityDetail,
  listDepartments,
  listExpertise,
  listMemberships,
  listUniversities,
  removeMembership,
  updateDepartment,
  updateExpertise,
  updateMembership,
  updateUniversity,
} from "../services/university.service.js";
import {
  createMembershipSchema,
  createUniversitySchema,
  departmentParamsSchema,
  expertiseParamsSchema,
  listUniversitiesSchema,
  membershipParamsSchema,
  universityIdSchema,
  updateCatalogItemSchema,
  updateMembershipSchema,
  updateUniversitySchema,
  upsertCatalogItemSchema,
} from "../validators/university.validator.js";

export async function create(request: Request, response: Response): Promise<void> {
  const input = createUniversitySchema.parse(request.body);
  const data = await createUniversity(input);
  response.status(201).json({ data });
}

export async function list(request: Request, response: Response): Promise<void> {
  const query = listUniversitiesSchema.parse(request.query);
  const result = await listUniversities(query);
  response.status(200).json(result);
}

export async function getOne(request: Request, response: Response): Promise<void> {
  const { id } = universityIdSchema.parse(request.params);
  const data = await getUniversityDetail(id, request.auth!.userId, request.auth!.roles);
  response.status(200).json({ data });
}

export async function update(request: Request, response: Response): Promise<void> {
  const { id } = universityIdSchema.parse(request.params);
  const input = updateUniversitySchema.parse(request.body);
  const data = await updateUniversity(id, request.auth!.userId, request.auth!.roles, input);
  response.status(200).json({ data });
}

export async function getDepartments(request: Request, response: Response): Promise<void> {
  const { id } = universityIdSchema.parse(request.params);
  const data = await listDepartments(id);
  response.status(200).json({ data });
}

export async function postDepartment(request: Request, response: Response): Promise<void> {
  const { id } = universityIdSchema.parse(request.params);
  const input = upsertCatalogItemSchema.parse(request.body);
  const data = await createDepartment(id, request.auth!.userId, request.auth!.roles, input);
  response.status(201).json({ data });
}

export async function patchDepartment(request: Request, response: Response): Promise<void> {
  const { id, departmentId } = departmentParamsSchema.parse(request.params);
  const input = updateCatalogItemSchema.parse(request.body);
  const data = await updateDepartment(id, departmentId, request.auth!.userId, request.auth!.roles, input);
  response.status(200).json({ data });
}

export async function removeDepartment(request: Request, response: Response): Promise<void> {
  const { id, departmentId } = departmentParamsSchema.parse(request.params);
  await deleteDepartment(id, departmentId, request.auth!.userId, request.auth!.roles);
  response.status(204).end();
}

export async function getExpertise(request: Request, response: Response): Promise<void> {
  const { id } = universityIdSchema.parse(request.params);
  const data = await listExpertise(id);
  response.status(200).json({ data });
}

export async function postExpertise(request: Request, response: Response): Promise<void> {
  const { id } = universityIdSchema.parse(request.params);
  const input = upsertCatalogItemSchema.parse(request.body);
  const data = await createExpertise(id, request.auth!.userId, request.auth!.roles, input);
  response.status(201).json({ data });
}

export async function patchExpertise(request: Request, response: Response): Promise<void> {
  const { id, expertiseId } = expertiseParamsSchema.parse(request.params);
  const input = updateCatalogItemSchema.parse(request.body);
  const data = await updateExpertise(id, expertiseId, request.auth!.userId, request.auth!.roles, input);
  response.status(200).json({ data });
}

export async function removeExpertise(request: Request, response: Response): Promise<void> {
  const { id, expertiseId } = expertiseParamsSchema.parse(request.params);
  await deleteExpertise(id, expertiseId, request.auth!.userId, request.auth!.roles);
  response.status(204).end();
}

export async function getMemberships(request: Request, response: Response): Promise<void> {
  const { id } = universityIdSchema.parse(request.params);
  const data = await listMemberships(id, request.auth!.userId, request.auth!.roles);
  response.status(200).json({ data });
}

export async function postMembership(request: Request, response: Response): Promise<void> {
  const { id } = universityIdSchema.parse(request.params);
  const input = createMembershipSchema.parse(request.body);
  const data = await addMembership(id, request.auth!.userId, request.auth!.roles, input);
  response.status(201).json({ data });
}

export async function patchMembership(request: Request, response: Response): Promise<void> {
  const { id, membershipId } = membershipParamsSchema.parse(request.params);
  const input = updateMembershipSchema.parse(request.body);
  const data = await updateMembership(id, membershipId, request.auth!.userId, request.auth!.roles, input);
  response.status(200).json({ data });
}

export async function deleteMembership(request: Request, response: Response): Promise<void> {
  const { id, membershipId } = membershipParamsSchema.parse(request.params);
  await removeMembership(id, membershipId, request.auth!.userId, request.auth!.roles);
  response.status(204).end();
}
