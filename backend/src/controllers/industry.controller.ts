import type { Request, Response } from "express";
import { CollaborationStatus } from "../generated/prisma/enums.js";
import {
  createCollaborationRequest,
  createPartner,
  createPartnerSupport,
  decideCollaboration,
  getCollaborationDetail,
  getPartnerDetail,
  listCollaborations,
  listIndustryOpportunities,
  listPartners,
  listPartnerSupports,
  updatePartner,
  updatePartnerSupport,
} from "../services/industry.service.js";
import {
  collaborationChangesSchema,
  collaborationDecisionSchema,
  createCollaborationSchema,
  createPartnerSchema,
  createSupportSchema,
  industryIdSchema,
  listCollaborationsSchema,
  listPartnersSchema,
  listSupportsSchema,
  updatePartnerSchema,
  updateSupportSchema,
} from "../validators/industry.validator.js";

export async function postPartner(request: Request, response: Response): Promise<void> {
  const input = createPartnerSchema.parse(request.body);
  const data = await createPartner(request.auth!.userId, request.auth!.roles, input);
  response.status(201).json({ data });
}

export async function getPartners(request: Request, response: Response): Promise<void> {
  const query = listPartnersSchema.parse(request.query);
  const result = await listPartners(query);
  response.status(200).json(result);
}

export async function getPartner(request: Request, response: Response): Promise<void> {
  const { id } = industryIdSchema.parse(request.params);
  const data = await getPartnerDetail(id, request.auth!.userId, request.auth!.roles);
  response.status(200).json({ data });
}

export async function patchPartner(request: Request, response: Response): Promise<void> {
  const { id } = industryIdSchema.parse(request.params);
  const input = updatePartnerSchema.parse(request.body);
  const data = await updatePartner(id, request.auth!.userId, request.auth!.roles, input);
  response.status(200).json({ data });
}

export async function postCollaboration(request: Request, response: Response): Promise<void> {
  const input = createCollaborationSchema.parse(request.body);
  const data = await createCollaborationRequest(request.auth!.userId, input);
  response.status(201).json({ data });
}

export async function getCollaborations(request: Request, response: Response): Promise<void> {
  const query = listCollaborationsSchema.parse(request.query);
  const result = await listCollaborations(request.auth!.userId, request.auth!.roles, query);
  response.status(200).json(result);
}

export async function getCollaboration(request: Request, response: Response): Promise<void> {
  const { id } = industryIdSchema.parse(request.params);
  const data = await getCollaborationDetail(id, request.auth!.userId, request.auth!.roles);
  response.status(200).json({ data });
}

export async function approveCollaboration(request: Request, response: Response): Promise<void> {
  const { id } = industryIdSchema.parse(request.params);
  const { note } = collaborationDecisionSchema.parse(request.body ?? {});
  const data = await decideCollaboration(id, request.auth!.userId, request.auth!.roles, CollaborationStatus.ACCEPTED, note);
  response.status(200).json({ data });
}

export async function rejectCollaboration(request: Request, response: Response): Promise<void> {
  const { id } = industryIdSchema.parse(request.params);
  const { note } = collaborationDecisionSchema.parse(request.body ?? {});
  const data = await decideCollaboration(id, request.auth!.userId, request.auth!.roles, CollaborationStatus.DECLINED, note);
  response.status(200).json({ data });
}

export async function requestCollaborationChanges(request: Request, response: Response): Promise<void> {
  const { id } = industryIdSchema.parse(request.params);
  const { message } = collaborationChangesSchema.parse(request.body);
  const data = await decideCollaboration(id, request.auth!.userId, request.auth!.roles, CollaborationStatus.UNDER_REVIEW, message);
  response.status(200).json({ data });
}

export async function postSupport(request: Request, response: Response): Promise<void> {
  const input = createSupportSchema.parse(request.body);
  const data = await createPartnerSupport(request.auth!.userId, input);
  response.status(201).json({ data });
}

export async function getSupports(request: Request, response: Response): Promise<void> {
  const query = listSupportsSchema.parse(request.query);
  const result = await listPartnerSupports(query);
  response.status(200).json(result);
}

export async function patchSupport(request: Request, response: Response): Promise<void> {
  const { id } = industryIdSchema.parse(request.params);
  const input = updateSupportSchema.parse(request.body);
  const data = await updatePartnerSupport(id, request.auth!.userId, request.auth!.roles, input);
  response.status(200).json({ data });
}

export async function getOpportunities(_request: Request, response: Response): Promise<void> {
  const data = await listIndustryOpportunities();
  response.status(200).json({ data });
}
