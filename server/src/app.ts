import cors from "cors";
import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { pool } from "./db/pool.js";
import { authRouter } from "./routes/auth.routes.js";
import { documentRouter } from "./routes/document.routes.js";

export const app = express();

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

app.get("/api/health", (_request, response) => {
  response.status(200).json({ status: "ok", service: "docquery-api" });
});

app.get("/api/health/ready", async (_request, response) => {
  await pool.query("SELECT 1");
  response.status(200).json({ status: "ready", database: "connected" });
});

app.use("/api/auth", authRouter);
app.use("/api/documents", documentRouter);

app.use((error: unknown, _request: express.Request, response: express.Response, next: express.NextFunction) => {
  if (response.headersSent) {
    next(error);
    return;
  }
  const statusCode = typeof error === "object" && error !== null && "statusCode" in error
    && typeof error.statusCode === "number" ? error.statusCode : 500;
  if (statusCode >= 500) console.error("Unhandled API error", error);
  response.status(statusCode).json({ error: statusCode >= 500 ? "Internal server error." : (error as Error).message });
});
