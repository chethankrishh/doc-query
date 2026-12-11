import dotenv from "dotenv";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const candidates = [resolve(process.cwd(), ".env"), resolve(process.cwd(), "../.env")];
const envPath = candidates.find((candidate) => existsSync(candidate));

if (envPath) dotenv.config({ path: envPath });
else dotenv.config();
