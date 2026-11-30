import { env, storageConfigured } from "../config/env.js";

export class StorageNotConfiguredError extends Error {
  constructor() {
    super("Private file storage is not configured. Set SUPABASE_URL, SUPABASE_STORAGE_BUCKET, and SUPABASE_SERVICE_ROLE_KEY.");
  }
}

export class StorageRequestError extends Error {
  constructor(message: string) {
    super(message);
  }
}

function getStorageConfig(): { baseUrl: string; bucket: string; serviceRoleKey: string } {
  if (!storageConfigured || !env.SUPABASE_URL || !env.SUPABASE_STORAGE_BUCKET || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new StorageNotConfiguredError();
  }
  return {
    baseUrl: env.SUPABASE_URL.replace(/\/+$/, ""),
    bucket: env.SUPABASE_STORAGE_BUCKET.trim(),
    serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY.trim(),
  };
}

function encodeObjectPath(objectPath: string): string {
  return objectPath.split("/").map((segment) => encodeURIComponent(segment)).join("/");
}

function authHeaders(serviceRoleKey: string): Record<string, string> {
  return {
    Authorization: `Bearer ${serviceRoleKey}`,
    apikey: serviceRoleKey,
    "Content-Type": "application/json",
  };
}

export function getConfiguredBucketName(): string {
  return getStorageConfig().bucket;
}

export async function createSignedUploadUrl(objectPath: string): Promise<{ signedUrl: string; token?: string; bucket: string }> {
  const { baseUrl, bucket, serviceRoleKey } = getStorageConfig();
  const url = `${baseUrl}/storage/v1/object/upload/sign/${encodeURIComponent(bucket)}/${encodeObjectPath(objectPath)}`;
  const response = await fetch(url, {
    method: "POST",
    headers: authHeaders(serviceRoleKey),
    body: JSON.stringify({}),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) {
    throw new StorageRequestError("Unable to create a signed upload URL.");
  }
  const payload = (await response.json()) as { url?: string; signedURL?: string; token?: string };
  const relativeOrFull = payload.url ?? payload.signedURL;
  if (!relativeOrFull) {
    throw new StorageRequestError("Storage service returned an invalid upload URL.");
  }
  const signedUrl = relativeOrFull.startsWith("http")
    ? relativeOrFull
    : `${baseUrl}/storage/v1${relativeOrFull.startsWith("/") ? "" : "/"}${relativeOrFull}`;
  return { signedUrl, ...(payload.token ? { token: payload.token } : {}), bucket };
}

export async function createSignedDownloadUrl(objectPath: string, expiresInSeconds = 120): Promise<string> {
  const { baseUrl, bucket, serviceRoleKey } = getStorageConfig();
  const url = `${baseUrl}/storage/v1/object/sign/${encodeURIComponent(bucket)}/${encodeObjectPath(objectPath)}`;
  const response = await fetch(url, {
    method: "POST",
    headers: authHeaders(serviceRoleKey),
    body: JSON.stringify({ expiresIn: expiresInSeconds }),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) {
    throw new StorageRequestError("Unable to create a signed download URL.");
  }
  const payload = (await response.json()) as { signedURL?: string; signedUrl?: string };
  const relativeOrFull = payload.signedURL ?? payload.signedUrl;
  if (!relativeOrFull) {
    throw new StorageRequestError("Storage service returned an invalid download URL.");
  }
  return relativeOrFull.startsWith("http")
    ? relativeOrFull
    : `${baseUrl}/storage/v1${relativeOrFull.startsWith("/") ? "" : "/"}${relativeOrFull}`;
}

export async function storageObjectExists(objectPath: string): Promise<boolean> {
  const { baseUrl, bucket, serviceRoleKey } = getStorageConfig();
  const url = `${baseUrl}/storage/v1/object/info/authenticated/${encodeURIComponent(bucket)}/${encodeObjectPath(objectPath)}`;
  const response = await fetch(url, {
    method: "GET",
    headers: { Authorization: `Bearer ${serviceRoleKey}`, apikey: serviceRoleKey },
    signal: AbortSignal.timeout(5000),
  });
  return response.ok;
}

export async function deleteStorageObject(objectPath: string): Promise<void> {
  const { baseUrl, bucket, serviceRoleKey } = getStorageConfig();
  const url = `${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodeObjectPath(objectPath)}`;
  await fetch(url, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${serviceRoleKey}`, apikey: serviceRoleKey },
    signal: AbortSignal.timeout(5000),
  });
}
