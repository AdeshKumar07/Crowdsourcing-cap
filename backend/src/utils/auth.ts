import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import type { SignOptions } from "jsonwebtoken";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import type { AppRoleCode } from "../generated/prisma/enums.js";

const SALT_ROUNDS = 12;
const dummyPasswordHash = bcrypt.hashSync(randomBytes(32).toString("base64url"), SALT_ROUNDS);

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password: string, hash?: string): Promise<boolean> {
  return bcrypt.compare(password, hash ?? dummyPasswordHash);
}

export function signAccessToken(subject: string, roles: AppRoleCode[]): string {
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32 || /^(REPLACE_|YOUR_)/i.test(env.JWT_SECRET)) {
    throw new Error("JWT signing is not configured.");
  }
  return jwt.sign({ roles }, env.JWT_SECRET, {
    algorithm: "HS256",
    subject,
    expiresIn: env.JWT_ACCESS_TOKEN_TTL as NonNullable<SignOptions["expiresIn"]>,
    issuer: "societal-challenge-platform",
    audience: "societal-challenge-platform-api",
  });
}

export interface AccessTokenClaims {
  subject: string;
  roleClaims: string[];
}

export function verifyAccessToken(token: string): AccessTokenClaims {
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32 || /^(REPLACE_|YOUR_)/i.test(env.JWT_SECRET)) {
    throw new Error("JWT verification is not configured.");
  }
  const payload = jwt.verify(token, env.JWT_SECRET, {
    algorithms: ["HS256"],
    issuer: "societal-challenge-platform",
    audience: "societal-challenge-platform-api",
  });
  if (typeof payload === "string" || !payload.sub) {
    throw new Error("Invalid access token.");
  }
  return {
    subject: payload.sub,
    roleClaims: Array.isArray(payload.roles) ? payload.roles.filter((role): role is string => typeof role === "string") : [],
  };
}
