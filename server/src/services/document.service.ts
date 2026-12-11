import { env } from "../config/env.js";
import {
  completeInitialProcessing,
  completeReplacement,
  createProcessingDocument,
  deleteDocumentForUser,
  findDocumentByIdForUser,
  listDocumentsByUser,
  markDocumentFailed,
  queueFileDeletion,
} from "../models/document.model.js";
import type { DocumentChunkInput } from "./chunking.service.js";
import { chunkPages } from "./chunking.service.js";
import { embedDocumentChunks, EMBEDDING_DIMENSIONS } from "./embedding.service.js";
import { createStorageKey, processFileDeletionQueue, removeStoredPdf, writeStoredPdf } from "./file-storage.service.js";
import { extractPdfText } from "./pdf-extraction.service.js";
import { HttpError } from "../utils/http-error.js";

const MAX_DOCUMENT_CHUNKS = 2_000;

export async function listUserDocuments(userId: string) {
  return listDocumentsByUser(userId);
}

export async function uploadDocument(input: {
  userId: string;
  originalName: string;
  mimeType: string;
  buffer: Buffer;
}) {
  const originalName = normalizePdfName(input.originalName);
  validatePdf(input.buffer, input.mimeType);
  const extracted = await safelyExtractPdf(input.buffer);
  const chunks = ensureUsefulChunks(chunkPages(extracted.pages));
  const storageKey = createStorageKey();

  const document = await createProcessingDocument({
    userId: input.userId,
    originalName,
    storageKey,
    fileSizeBytes: input.buffer.byteLength,
  });

  let stored = false;
  try {
    const vectors = await embedDocumentChunks(chunks.map((chunk) => chunk.content));
    const embeddedChunks = attachEmbeddings(chunks, vectors);
    await writeStoredPdf(input.buffer, storageKey);
    stored = true;
    await completeInitialProcessing({
      documentId: document.id,
      userId: input.userId,
      version: 1,
      pageCount: extracted.pageCount,
      embeddingModel: env.GEMINI_EMBEDDING_MODEL,
      chunks: embeddedChunks,
    });
    return { id: document.id, status: "ready" as const, name: originalName, pageCount: extracted.pageCount, version: 1 };
  } catch (error) {
    const safeMessage = error instanceof HttpError
      ? error.message
      : "Document processing failed. Check the PDF and Gemini configuration, then retry.";
    await markDocumentFailed(document.id, input.userId, safeMessage).catch(() => undefined);
    if (stored) await queueAndRemoveFile(storageKey);
    throw error;
  }
}

export async function replaceDocument(input: {
  userId: string;
  documentId: string;
  originalName: string;
  mimeType: string;
  buffer: Buffer;
}) {
  const existing = await findDocumentByIdForUser(input.documentId, input.userId);
  if (!existing) throw new HttpError(404, "Document not found.");

  const originalName = normalizePdfName(input.originalName);
  validatePdf(input.buffer, input.mimeType);
  const extracted = await safelyExtractPdf(input.buffer);
  const chunks = ensureUsefulChunks(chunkPages(extracted.pages));
  const vectors = await embedDocumentChunks(chunks.map((chunk) => chunk.content));
  const embeddedChunks = attachEmbeddings(chunks, vectors);
  const newStorageKey = createStorageKey();

  try {
    await writeStoredPdf(input.buffer, newStorageKey);
    await completeReplacement({
      document: existing,
      originalName,
      storageKey: newStorageKey,
      fileSizeBytes: input.buffer.byteLength,
      pageCount: extracted.pageCount,
      embeddingModel: env.GEMINI_EMBEDDING_MODEL,
      chunks: embeddedChunks,
    });
  } catch (error) {
    await queueAndRemoveFile(newStorageKey);
    throw error;
  }

  await processFileDeletionQueue();
  return { id: existing.id, status: "ready" as const, name: originalName, pageCount: extracted.pageCount, version: existing.version + 1 };
}

export async function deleteUserDocument(documentId: string, userId: string): Promise<boolean> {
  const deleted = await deleteDocumentForUser(documentId, userId);
  if (deleted) await processFileDeletionQueue();
  return deleted;
}

function normalizePdfName(originalName: string): string {
  const name = originalName.replace(/\\/g, "/").split("/").pop()?.replace(/[\u0000-\u001f\u007f]/g, "").trim() ?? "";
  if (!name || name.length > 255 || !name.toLowerCase().endsWith(".pdf")) {
    throw new HttpError(400, "Choose a PDF file with a valid filename.");
  }
  return name;
}

function validatePdf(buffer: Buffer, mimeType: string): void {
  if (!buffer.length) throw new HttpError(400, "The uploaded PDF is empty.");
  if (mimeType !== "application/pdf" && mimeType !== "application/octet-stream") {
    throw new HttpError(415, "Only PDF files are supported.");
  }
  if (!buffer.subarray(0, 1024).includes(Buffer.from("%PDF-"))) {
    throw new HttpError(415, "The uploaded file is not a valid PDF.");
  }
}

async function safelyExtractPdf(buffer: Buffer) {
  try {
    const result = await extractPdfText(buffer);
    if (result.pageCount > 2_000) throw new HttpError(413, "This PDF is too long for the current MVP limit of 2,000 pages.");
    return result;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error instanceof Error && error.message.includes("No readable text was found")) {
      throw new HttpError(422, error.message);
    }
    if (error instanceof Error && error.message === "PDF page limit exceeded.") {
      throw new HttpError(413, "This PDF is too long for the current MVP limit of 2,000 pages.");
    }
    if (error instanceof Error && error.message === "PDF text limit exceeded.") {
      throw new HttpError(413, "This PDF contains too much extracted text for the current MVP limit. Split it into smaller files.");
    }
    throw new HttpError(422, "This PDF could not be read. It may be damaged or password-protected.");
  }
}

function ensureUsefulChunks(chunks: DocumentChunkInput[]): DocumentChunkInput[] {
  if (chunks.length === 0) throw new HttpError(422, "No readable text was found in the PDF.");
  if (chunks.length > MAX_DOCUMENT_CHUNKS) {
    throw new HttpError(413, `This PDF produces more than ${MAX_DOCUMENT_CHUNKS} text chunks; split it into smaller files.`);
  }
  return chunks;
}

function attachEmbeddings(chunks: DocumentChunkInput[], vectors: number[][]): Array<DocumentChunkInput & { embedding: number[] }> {
  if (vectors.length !== chunks.length || vectors.some((vector) => vector.length !== EMBEDDING_DIMENSIONS)) {
    throw new HttpError(502, "Gemini returned an incomplete embedding set. No previous document content was replaced.");
  }
  return chunks.map((chunk, index) => ({ ...chunk, embedding: vectors[index] }));
}

async function queueAndRemoveFile(storageKey: string): Promise<void> {
  try {
    await removeStoredPdf(storageKey);
  } catch {
    await queueFileDeletion(storageKey).catch(() => undefined);
  }
}
