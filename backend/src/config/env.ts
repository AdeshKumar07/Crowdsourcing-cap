import { resolve } from "node:path";
import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ path: resolve(process.cwd(), ".env"), quiet: true });
dotenv.config({ path: resolve(process.cwd(), "..", ".env"), quiet: true });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(8081),
  DB_HOST: z.string().min(1).default("aws-0-ap-northeast-2.pooler.supabase.com"),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(5432),
  DB_NAME: z.string().min(1).default("postgres"),
  DB_USERNAME: z.string().min(1).default("postgres.htdzlvlfdyssleumlyzi"),
  DB_PASSWORD: z.string().optional(),
  DB_POOL_SIZE: z.coerce.number().int().min(1).max(50).default(5),
  DB_SSL_CA_PATH: z.string().trim().min(1).optional(),
  ALLOWED_ORIGINS: z.string().default("http://localhost:5173"),
  AI_SERVICE_BASE_URL: z.string().url().default("http://127.0.0.1:8000"),
  AI_SERVICE_URL: z.string().url().optional(),
  AI_REQUEST_TIMEOUT_SECONDS: z.coerce.number().min(3).max(120).default(20),
  JWT_SECRET: z.string().optional(),
  JWT_ACCESS_TOKEN_TTL: z.string().regex(/^[1-9]\d*(s|m|h|d)$/).default("15m"),
  AI_SERVICE_TOKEN: z.string().optional(),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_STORAGE_BUCKET: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  OTP_EXPIRY_MINUTES: z.coerce.number().int().min(1).max(60).default(10),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  throw new Error("Invalid application environment configuration.");
}

export const env = parsed.data;
export const aiServiceBaseUrl = env.AI_SERVICE_URL ?? env.AI_SERVICE_BASE_URL;
export const allowedOrigins = env.ALLOWED_ORIGINS.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

export const databaseConfigured = Boolean(
  env.DB_PASSWORD && !/^(PASTE_|YOUR_|REPLACE_)/i.test(env.DB_PASSWORD),
);

function isConfiguredValue(value: string | undefined): boolean {
  return Boolean(value && value.trim().length > 0 && !/^(PASTE_|YOUR_|REPLACE_)/i.test(value.trim()) && !value.includes("YOUR_PROJECT_REF"));
}

export const storageConfigured = Boolean(
  isConfiguredValue(env.SUPABASE_URL) &&
    isConfiguredValue(env.SUPABASE_STORAGE_BUCKET) &&
    isConfiguredValue(env.SUPABASE_SERVICE_ROLE_KEY),
);

export const smtpConfigured = Boolean(
  isConfiguredValue(env.SMTP_HOST) &&
    isConfiguredValue(env.SMTP_USER) &&
    isConfiguredValue(env.SMTP_PASS),
);

