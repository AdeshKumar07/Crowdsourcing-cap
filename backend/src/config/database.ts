import { PrismaPg } from "@prisma/adapter-pg";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Pool } from "pg";
import type { PoolConfig } from "pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { databaseConfigured, env } from "./env.js";

let prisma: PrismaClient | undefined;
let pool: Pool | undefined;
let warnedAboutUnverifiedTls = false;

function databaseCaPath(): string {
  return env.DB_SSL_CA_PATH ?? resolve(process.cwd(), "..", "infra", "certs", "prod-ca-2021.crt");
}

export function assertDatabaseTlsConfiguration(): void {
  if (env.NODE_ENV === "production" && !existsSync(databaseCaPath())) {
    throw new Error("The Supabase CA certificate is required in production.");
  }
}

function getDatabaseTlsOptions(): NonNullable<PoolConfig["ssl"]> {
  const caPath = databaseCaPath();
  if (existsSync(caPath)) {
    return { ca: readFileSync(caPath), rejectUnauthorized: true };
  }
  if (env.NODE_ENV === "production") {
    throw new Error("The Supabase CA certificate is required in production.");
  }
  if (!warnedAboutUnverifiedTls) {
    console.warn("Database TLS is encrypted, but certificate verification is disabled until DB_SSL_CA_PATH is configured.");
    warnedAboutUnverifiedTls = true;
  }
  return { rejectUnauthorized: false };
}

export function getPrisma(): PrismaClient {
  if (!databaseConfigured) {
    throw new Error("Database is not configured.");
  }

  pool ??= new Pool({
    host: env.DB_HOST,
    port: env.DB_PORT,
    database: env.DB_NAME,
    user: env.DB_USERNAME,
    password: env.DB_PASSWORD,
    max: env.DB_POOL_SIZE,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    ssl: getDatabaseTlsOptions(),
  });
  pool.on("error", (err) => {
    console.warn("PostgreSQL pool idle client error:", err.message);
  });
  prisma ??= new PrismaClient({ adapter: new PrismaPg(pool) });
  return prisma;
}

export function getDatabasePoolStats(): {
  totalCount: number;
  idleCount: number;
  waitingCount: number;
} | null {
  if (!pool) return null;
  return {
    totalCount: pool.totalCount,
    idleCount: pool.idleCount,
    waitingCount: pool.waitingCount,
  };
}

export async function disconnectDatabase(): Promise<void> {
  if (prisma) {
    await prisma.$disconnect();
    prisma = undefined;
  }
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}
