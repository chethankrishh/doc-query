import type { Request, Response } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { authenticate, createSessionToken, register, toPublicUser } from "../services/auth.service.js";

const emailSchema = z.string().trim().email().max(254).transform((email) => email.toLowerCase());
const passwordSchema = z.string().min(1).refine((value) => Buffer.byteLength(value, "utf8") <= 72, {
  message: "Password must be no more than 72 bytes.",
});
const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema.min(12, "Password must be at least 12 characters."),
}).strict();
const loginSchema = z.object({ email: emailSchema, password: passwordSchema }).strict();

const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: env.JWT_EXPIRES_IN_SECONDS * 1000,
};

function setSession(response: Response, user: { id: string; email: string }): void {
  response.cookie("docquery_session", createSessionToken(user), cookieOptions);
}

export async function registerController(request: Request, response: Response): Promise<void> {
  const parsed = registerSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Invalid registration details.", details: parsed.error.flatten().fieldErrors });
    return;
  }
  const user = await register(parsed.data.email, parsed.data.password);
  setSession(response, user);
  response.status(201).json({ user: toPublicUser(user) });
}

export async function loginController(request: Request, response: Response): Promise<void> {
  const parsed = loginSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Invalid login details." });
    return;
  }
  const user = await authenticate(parsed.data.email, parsed.data.password);
  setSession(response, user);
  response.status(200).json({ user: toPublicUser(user) });
}

export function logoutController(_request: Request, response: Response): void {
  response.clearCookie("docquery_session", {
    httpOnly: cookieOptions.httpOnly,
    secure: cookieOptions.secure,
    sameSite: cookieOptions.sameSite,
    path: cookieOptions.path,
  });
  response.status(200).json({ status: "signed_out" });
}

export function meController(request: Request, response: Response): void {
  response.setHeader("Cache-Control", "no-store");
  response.status(200).json({ user: { id: request.auth!.userId, email: request.auth!.email } });
}
