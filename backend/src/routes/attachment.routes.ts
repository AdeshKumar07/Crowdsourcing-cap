import { randomUUID } from "node:crypto";
import { Router } from "express";
import { AppRoleCode, ChallengeStatus } from "../generated/prisma/enums.js";
import { getPrisma } from "../config/database.js";
import { authorizeRoles } from "../middlewares/authorize-roles.js";
import {
  createSignedDownloadUrl,
  createSignedUploadUrl,
  deleteStorageObject,
  getConfiguredBucketName,
  storageObjectExists,
} from "../services/storage.service.js";
import {
  attachmentParamsSchema,
  attachmentUploadUrlSchema,
  registerAttachmentSchema,
} from "../validators/attachment.validator.js";
import { challengeIdSchema } from "../validators/challenge.validator.js";

export const attachmentRouter = Router({ mergeParams: true });

const publicStatuses: ChallengeStatus[] = [
  ChallengeStatus.APPROVED,
  ChallengeStatus.IN_PROGRESS,
  ChallengeStatus.COMPLETED,
];
const staffRoles: AppRoleCode[] = [
  AppRoleCode.GOVERNMENT_REVIEWER,
  AppRoleCode.PLATFORM_ADMIN,
];
const editableAttachmentStatuses: ChallengeStatus[] = [
  ChallengeStatus.DRAFT,
  ChallengeStatus.SUBMITTED,
  ChallengeStatus.NEEDS_INFORMATION,
];

function sanitizeFileName(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "attachment";
  return base.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 120) || "attachment";
}

function canView(roles: AppRoleCode[], userId: string, creatorId: string, status: ChallengeStatus): boolean {
  return roles.some((r) => staffRoles.includes(r)) || creatorId === userId || publicStatuses.includes(status);
}

attachmentRouter.post(
  "/upload-url",
  authorizeRoles(AppRoleCode.CITIZEN),
  async (request, response, next) => {
    try {
      const { id } = challengeIdSchema.parse(request.params);
      const input = attachmentUploadUrlSchema.parse(request.body);
      const challenge = await getPrisma().challenge.findUnique({
        where: { id },
        select: { id: true, creatorId: true, status: true },
      });
      if (!challenge) {
        response.status(404).json({ error: { message: "Challenge not found." } });
        return;
      }
      if (challenge.creatorId !== request.auth!.userId) {
        response.status(403).json({ error: { message: "Only the challenge creator may attach files." } });
        return;
      }
      if (!editableAttachmentStatuses.includes(challenge.status)) {
        response.status(409).json({ error: { message: "Attachments cannot be added in the current workflow status." } });
        return;
      }

      const storagePath = `challenges/${challenge.id}/${randomUUID()}-${sanitizeFileName(input.fileName)}`;
      const upload = await createSignedUploadUrl(storagePath);
      response.status(200).json({
        data: {
          uploadUrl: upload.signedUrl,
          storagePath,
          storageBucket: upload.bucket,
          ...(upload.token ? { token: upload.token } : {}),
        },
      });
    } catch (error) {
      next(error);
    }
  },
);

attachmentRouter.post(
  "/",
  authorizeRoles(AppRoleCode.CITIZEN),
  async (request, response, next) => {
    try {
      const { id } = challengeIdSchema.parse(request.params);
      const input = registerAttachmentSchema.parse(request.body);
      const db = getPrisma();
      const challenge = await db.challenge.findUnique({
        where: { id },
        select: { id: true, creatorId: true, status: true },
      });
      if (!challenge) {
        response.status(404).json({ error: { message: "Challenge not found." } });
        return;
      }
      if (challenge.creatorId !== request.auth!.userId) {
        response.status(403).json({ error: { message: "Only the challenge creator may attach files." } });
        return;
      }
      if (!editableAttachmentStatuses.includes(challenge.status)) {
        response.status(409).json({ error: { message: "Attachments cannot be added in the current workflow status." } });
        return;
      }
      if (!input.storagePath.startsWith(`challenges/${challenge.id}/`)) {
        response.status(400).json({ error: { message: "Invalid attachment storage path for this challenge." } });
        return;
      }

      const bucket = getConfiguredBucketName();
      const exists = await storageObjectExists(input.storagePath);
      if (!exists) {
        response.status(400).json({ error: { message: "Uploaded file was not found in private storage." } });
        return;
      }

      const created = await db.challengeAttachment.create({
        data: {
          challengeId: challenge.id,
          uploadedById: request.auth!.userId,
          fileName: input.fileName,
          storageBucket: bucket,
          storagePath: input.storagePath,
          mediaType: input.mediaType,
          sizeBytes: BigInt(input.sizeBytes),
          ...(input.checksum ? { checksum: input.checksum } : {}),
        },
        select: { id: true, fileName: true, mediaType: true, sizeBytes: true, createdAt: true },
      });

      response.status(201).json({
        data: { ...created, sizeBytes: created.sizeBytes.toString() },
      });
    } catch (error) {
      next(error);
    }
  },
);

attachmentRouter.get(
  "/:attachmentId/download-url",
  async (request, response, next) => {
    try {
      const { id, attachmentId } = attachmentParamsSchema.parse(request.params);
      const attachment = await getPrisma().challengeAttachment.findFirst({
        where: { id: attachmentId, challengeId: id },
        select: {
          id: true,
          fileName: true,
          storagePath: true,
          challenge: { select: { creatorId: true, status: true } },
        },
      });
      if (
        !attachment ||
        !canView(request.auth!.roles, request.auth!.userId, attachment.challenge.creatorId, attachment.challenge.status)
      ) {
        response.status(404).json({ error: { message: "Attachment not found." } });
        return;
      }

      const expiresInSeconds = 120;
      const downloadUrl = await createSignedDownloadUrl(attachment.storagePath, expiresInSeconds);
      response.status(200).json({ data: { downloadUrl, expiresInSeconds, fileName: attachment.fileName } });
    } catch (error) {
      next(error);
    }
  },
);

attachmentRouter.delete(
  "/:attachmentId",
  authorizeRoles(AppRoleCode.CITIZEN),
  async (request, response, next) => {
    try {
      const { id, attachmentId } = attachmentParamsSchema.parse(request.params);
      const db = getPrisma();
      const attachment = await db.challengeAttachment.findFirst({
        where: { id: attachmentId, challengeId: id },
        select: {
          id: true,
          storagePath: true,
          challenge: { select: { creatorId: true, status: true } },
        },
      });
      if (!attachment) {
        response.status(404).json({ error: { message: "Attachment not found." } });
        return;
      }
      if (attachment.challenge.creatorId !== request.auth!.userId) {
        response.status(403).json({ error: { message: "Only the challenge creator may remove attachments." } });
        return;
      }
      if (!editableAttachmentStatuses.includes(attachment.challenge.status)) {
        response.status(409).json({ error: { message: "Attachments cannot be removed in the current workflow status." } });
        return;
      }

      await deleteStorageObject(attachment.storagePath).catch(() => undefined);
      await db.challengeAttachment.delete({ where: { id: attachment.id } });
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  },
);
