import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";

const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

export function requireClientOrigin(request: Request, response: Response, next: NextFunction): void {
  if (safeMethods.has(request.method) || request.get("origin") === env.CLIENT_ORIGIN) {
    next();
    return;
  }
  response.status(403).json({ error: "Request origin is not allowed." });
}
