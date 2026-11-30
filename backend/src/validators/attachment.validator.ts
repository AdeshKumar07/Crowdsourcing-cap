import { z } from "zod";

export const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_ATTACHMENT_MEDIA_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "text/plain",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

const allowedMediaTypeSet = new Set<string>(ALLOWED_ATTACHMENT_MEDIA_TYPES);

export const attachmentUploadUrlSchema = z
  .object({
    fileName: z.string().trim().min(1).max(255),
    mediaType: z.string().trim().toLowerCase().refine((val) => allowedMediaTypeSet.has(val), {
      message: "Unsupported file type. Allowed: JPEG, PNG, WebP, PDF, TXT, DOCX.",
    }),
    sizeBytes: z.coerce.number().int().min(1).max(MAX_ATTACHMENT_SIZE_BYTES),
  })
  .strict();

export const registerAttachmentSchema = z
  .object({
    fileName: z.string().trim().min(1).max(255),
    storagePath: z.string().trim().min(1).max(1024),
    mediaType: z.string().trim().toLowerCase().refine((val) => allowedMediaTypeSet.has(val), {
      message: "Unsupported file type.",
    }),
    sizeBytes: z.coerce.number().int().min(1).max(MAX_ATTACHMENT_SIZE_BYTES),
    checksum: z.string().trim().max(128).optional(),
  })
  .strict();

export const attachmentParamsSchema = z
  .object({
    id: z.string().uuid(),
    attachmentId: z.string().uuid(),
  })
  .strict();
