import { Router } from "express";
import { authenticate } from "../middlewares/authenticate.js";
import {
  approveProposal,
  createDeliverable,
  createMilestone,
  createProject,
  createProposal,
  createTestResult,
  deleteMilestone,
  getImplementation,
  getProjectDetail,
  getProjectProgress,
  listDeliverables,
  listMilestones,
  listProjectApprovals,
  listProjects,
  listProposals,
  listTestResults,
  submitProjectApproval,
  updateDeliverable,
  updateMilestone,
  updateProject,
  upsertImplementation,
} from "../services/project.service.js";
import {
  createApprovalSchema,
  createDeliverableSchema,
  createMilestoneSchema,
  createProjectSchema,
  createProposalSchema,
  createTestResultSchema,
  deliverableParamsSchema,
  listProjectsSchema,
  milestoneParamsSchema,
  projectIdSchema,
  proposalIdSchema,
  updateDeliverableSchema,
  updateMilestoneSchema,
  updateProjectSchema,
  upsertImplementationSchema,
} from "../validators/project.validator.js";

export const projectRouter = Router();

projectRouter.use(authenticate);

projectRouter.get("/proposals", async (_request, response, next) => {
  try {
    const data = await listProposals();
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

projectRouter.post("/proposals", async (request, response, next) => {
  try {
    const input = createProposalSchema.parse(request.body);
    const data = await createProposal(request.auth!.userId, request.auth!.roles, input);
    response.status(201).json({ data });
  } catch (error) { next(error); }
});

projectRouter.post("/proposals/:proposalId/approve", async (request, response, next) => {
  try {
    const { proposalId } = proposalIdSchema.parse(request.params);
    const data = await approveProposal(proposalId, request.auth!.userId, request.auth!.roles);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

projectRouter.post("/", async (request, response, next) => {
  try {
    const input = createProjectSchema.parse(request.body);
    const data = await createProject(request.auth!.userId, request.auth!.roles, input);
    response.status(201).json({ data });
  } catch (error) { next(error); }
});

projectRouter.get("/", async (request, response, next) => {
  try {
    const query = listProjectsSchema.parse(request.query);
    const result = await listProjects(query);
    response.status(200).json(result);
  } catch (error) { next(error); }
});

projectRouter.get("/:id", async (request, response, next) => {
  try {
    const { id } = projectIdSchema.parse(request.params);
    const data = await getProjectDetail(id);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

projectRouter.patch("/:id", async (request, response, next) => {
  try {
    const { id } = projectIdSchema.parse(request.params);
    const input = updateProjectSchema.parse(request.body);
    const data = await updateProject(id, request.auth!.userId, request.auth!.roles, input);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

projectRouter.get("/:id/progress", async (request, response, next) => {
  try {
    const { id } = projectIdSchema.parse(request.params);
    const data = await getProjectProgress(id);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

projectRouter.post("/:id/milestones", async (request, response, next) => {
  try {
    const { id } = projectIdSchema.parse(request.params);
    const input = createMilestoneSchema.parse(request.body);
    const data = await createMilestone(id, request.auth!.userId, request.auth!.roles, input);
    response.status(201).json({ data });
  } catch (error) { next(error); }
});

projectRouter.get("/:id/milestones", async (request, response, next) => {
  try {
    const { id } = projectIdSchema.parse(request.params);
    const data = await listMilestones(id);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

projectRouter.patch("/:id/milestones/:milestoneId", async (request, response, next) => {
  try {
    const { id, milestoneId } = milestoneParamsSchema.parse(request.params);
    const input = updateMilestoneSchema.parse(request.body);
    const data = await updateMilestone(id, milestoneId, request.auth!.userId, request.auth!.roles, input);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

projectRouter.delete("/:id/milestones/:milestoneId", async (request, response, next) => {
  try {
    const { id, milestoneId } = milestoneParamsSchema.parse(request.params);
    await deleteMilestone(id, milestoneId, request.auth!.userId, request.auth!.roles);
    response.status(204).end();
  } catch (error) { next(error); }
});

projectRouter.post("/:id/deliverables", async (request, response, next) => {
  try {
    const { id } = projectIdSchema.parse(request.params);
    const input = createDeliverableSchema.parse(request.body);
    const data = await createDeliverable(id, request.auth!.userId, request.auth!.roles, input);
    response.status(201).json({ data });
  } catch (error) { next(error); }
});

projectRouter.get("/:id/deliverables", async (request, response, next) => {
  try {
    const { id } = projectIdSchema.parse(request.params);
    const data = await listDeliverables(id);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

projectRouter.patch("/:id/deliverables/:deliverableId", async (request, response, next) => {
  try {
    const { id, deliverableId } = deliverableParamsSchema.parse(request.params);
    const input = updateDeliverableSchema.parse(request.body);
    const data = await updateDeliverable(id, deliverableId, request.auth!.userId, request.auth!.roles, input);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

projectRouter.post("/:id/approvals", async (request, response, next) => {
  try {
    const { id } = projectIdSchema.parse(request.params);
    const input = createApprovalSchema.parse(request.body);
    const data = await submitProjectApproval(id, request.auth!.userId, request.auth!.roles, input);
    response.status(201).json({ data });
  } catch (error) { next(error); }
});

projectRouter.get("/:id/approvals", async (request, response, next) => {
  try {
    const { id } = projectIdSchema.parse(request.params);
    const data = await listProjectApprovals(id);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

projectRouter.post("/:id/test-results", async (request, response, next) => {
  try {
    const { id } = projectIdSchema.parse(request.params);
    const input = createTestResultSchema.parse(request.body);
    const data = await createTestResult(id, request.auth!.userId, request.auth!.roles, input);
    response.status(201).json({ data });
  } catch (error) { next(error); }
});

projectRouter.get("/:id/test-results", async (request, response, next) => {
  try {
    const { id } = projectIdSchema.parse(request.params);
    const data = await listTestResults(id);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

projectRouter.post("/:id/implementation", async (request, response, next) => {
  try {
    const { id } = projectIdSchema.parse(request.params);
    const input = upsertImplementationSchema.parse(request.body);
    const data = await upsertImplementation(id, request.auth!.userId, request.auth!.roles, input);
    response.status(201).json({ data });
  } catch (error) { next(error); }
});

projectRouter.get("/:id/implementation", async (request, response, next) => {
  try {
    const { id } = projectIdSchema.parse(request.params);
    const data = await getImplementation(id);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

projectRouter.patch("/:id/implementation", async (request, response, next) => {
  try {
    const { id } = projectIdSchema.parse(request.params);
    const input = upsertImplementationSchema.parse(request.body);
    const data = await upsertImplementation(id, request.auth!.userId, request.auth!.roles, input);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});
