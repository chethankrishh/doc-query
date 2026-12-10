import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { createUser, findUserByEmail, type UserRecord } from "../models/user.model.js";

const BCRYPT_ROUNDS = 12;
const JWT_ISSUER = "docquery-api";
const JWT_AUDIENCE = "docquery-web";
const dummyPasswordHash = bcrypt.hash(randomBytes(32).toString("hex"), BCRYPT_ROUNDS);

export interface PublicUser {
  id: string;
  email: string;
  createdAt: string;
}

export function toPublicUser(user: UserRecord): PublicUser {
  return { id: user.id, email: user.email, createdAt: user.createdAt.toISOString() };
}

export async function register(email: string, password: string): Promise<UserRecord> {
  const existing = await findUserByEmail(email);
  if (existing) throw Object.assign(new Error("An account with this email already exists."), { statusCode: 409 });

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  try {
    return await createUser(email, passwordHash);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw Object.assign(new Error("An account with this email already exists."), { statusCode: 409 });
    }
    throw error;
  }
}

export async function authenticate(email: string, password: string): Promise<UserRecord> {
  const user = await findUserByEmail(email);
  const passwordHash = user?.passwordHash ?? await dummyPasswordHash;
  const passwordMatches = await bcrypt.compare(password, passwordHash);
  if (!user || !passwordMatches) {
    throw Object.assign(new Error("Email or password is incorrect."), { statusCode: 401 });
  }
  return user;
}

export function createSessionToken(user: Pick<UserRecord, "id" | "email">): string {
  return jwt.sign({ email: user.email }, env.JWT_SECRET, {
    algorithm: "HS256",
    subject: user.id,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    expiresIn: env.JWT_EXPIRES_IN_SECONDS,
  });
}

export function verifySessionToken(token: string): { userId: string; email: string } {
  const payload = jwt.verify(token, env.JWT_SECRET, {
    algorithms: ["HS256"],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
  if (typeof payload === "string" || typeof payload.sub !== "string" || typeof payload.email !== "string") {
    throw new Error("Invalid session claims");
  }
  return { userId: payload.sub, email: payload.email };
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
}
