import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CLIENT_ORIGIN: z.string().url().transform((value) => new URL(value).origin).default("http://localhost:3000"),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN_SECONDS: z.coerce.number().int().positive().max(604800).default(86400),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_EMBEDDING_MODEL: z.string().trim().min(1).default("gemini-embedding-001"),
  GEMINI_GENERATION_MODEL: z.string().trim().min(1).default("gemini-3.1-flash-lite"),
  UPLOAD_DIR: z.string().trim().min(1).default("./storage/uploads"),
  MAX_UPLOAD_SIZE_MB: z.coerce.number().int().positive().max(50).default(20),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ");
  throw new Error(`Invalid server environment: ${details}`);
}

export const env = parsed.data;
