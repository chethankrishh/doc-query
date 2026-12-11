import { mkdir, open, unlink } from "node:fs/promises";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";
import { listPendingFileDeletions, markFileDeletionComplete } from "../models/document.model.js";

const serverRoot = resolve(__dirname, "../../");
const storageRoot = resolve(serverRoot, env.UPLOAD_DIR);

export function createStorageKey(): string {
  return `${randomUUID()}.pdf`;
}

export async function writeStoredPdf(buffer: Buffer, storageKey: string): Promise<void> {
  await mkdir(storageRoot, { recursive: true, mode: 0o700 });
  const destination = resolveStoredPath(storageKey);
  const handle = await open(destination, "wx", 0o600);
  try {
    await handle.writeFile(buffer);
  } catch (error) {
    await handle.close().catch(() => undefined);
    await unlink(destination).catch(() => undefined);
    throw error;
  } finally {
    await handle.close().catch(() => undefined);
  }
}

export async function removeStoredPdf(storageKey: string): Promise<void> {
  try {
    await unlink(resolveStoredPath(storageKey));
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") return;
    throw error;
  }
}

export async function processFileDeletionQueue(): Promise<void> {
  let pending: string[];
  try {
    pending = await listPendingFileDeletions(20);
  } catch {
    return;
  }
  for (const storageKey of pending) {
    try {
      await removeStoredPdf(storageKey);
      await markFileDeletionComplete(storageKey);
    } catch (error) {
      console.warn("Deferred private-file cleanup will be retried", getErrorCode(error));
    }
  }
}

function resolveStoredPath(storageKey: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$/i.test(storageKey)) {
    throw new Error("Invalid private document storage key.");
  }
  const filePath = resolve(storageRoot, storageKey);
  if (filePath !== join(storageRoot, storageKey)) throw new Error("Document path escaped its private storage directory.");
  return filePath;
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return typeof error === "object" && error !== null && "code" in error;
}

function getErrorCode(error: unknown): string {
  return isNodeError(error) && error.code ? error.code : "unknown";
}
