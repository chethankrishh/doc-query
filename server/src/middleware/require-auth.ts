import type { NextFunction, Request, Response } from "express";
import { verifySessionToken } from "../services/auth.service.js";

export function requireAuth(request: Request, response: Response, next: NextFunction): void {
  const token = request.cookies?.docquery_session as string | undefined;
  if (!token) {
    response.status(401).json({ error: "Authentication required." });
    return;
  }

  try {
    request.auth = verifySessionToken(token);
    next();
  } catch {
    response.clearCookie("docquery_session", { path: "/" });
    response.status(401).json({ error: "Session expired or invalid." });
  }
}
