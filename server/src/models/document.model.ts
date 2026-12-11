import type { PoolClient } from "pg";
import { pool } from "../db/pool.js";
import { HttpError } from "../utils/http-error.js";
import type { DocumentChunkInput } from "../services/chunking.service.js";

export type DocumentStatus = "processing" | "ready" | "failed";

export interface DocumentSummary {
  id: string;
  name: string;
  status: DocumentStatus;
  fileSizeBytes: number;
  pageCount: number | null;
  version: number;
  createdAt: string;
  errorMessage: string | null;
}

export interface DocumentRecord {
  id: string;
  userId: string;
  originalName: string;
  storageKey: string;
  fileSizeBytes: number;
  status: DocumentStatus;
  version: number;
}

interface DocumentRow {
  id: string;
  user_id: string;
  original_name: string;
  storage_key: string;
  file_size_bytes: string;
  page_count: number | null;
  version: number;
  status: DocumentStatus;
  created_at: Date;
  error_message: string | null;
}

function toRecord(row: DocumentRow): DocumentRecord {
  return {
    id: row.id,
    userId: row.user_id,
    originalName: row.original_name,
    storageKey: row.storage_key,
    fileSizeBytes: Number(row.file_size_bytes),
    status: row.status,
    version: row.version,
  };
}

export async function listDocumentsByUser(userId: string): Promise<DocumentSummary[]> {
  const result = await pool.query<DocumentRow>(
    `SELECT id, user_id, original_name, storage_key, file_size_bytes, page_count, version,
            status, created_at, error_message
     FROM documents WHERE user_id = $1 ORDER BY created_at DESC`,
    [userId],
  );
  return result.rows.map((row) => ({
    id: row.id,
    name: row.original_name,
    status: row.status,
    fileSizeBytes: Number(row.file_size_bytes),
    pageCount: row.page_count,
    version: row.version,
    createdAt: row.created_at.toISOString(),
    errorMessage: row.error_message,
  }));
}

export async function findDocumentByIdForUser(documentId: string, userId: string): Promise<DocumentRecord | null> {
  const result = await pool.query<DocumentRow>(
    `SELECT id, user_id, original_name, storage_key, file_size_bytes, page_count, version,
            status, created_at, error_message
     FROM documents WHERE id = $1 AND user_id = $2`,
    [documentId, userId],
  );
  return result.rows[0] ? toRecord(result.rows[0]) : null;
}

export async function findReadyDocumentsForUser(documentIds: string[], userId: string): Promise<Array<{ id: string; name: string; status: DocumentStatus }>> {
  const result = await pool.query<{ id: string; original_name: string; status: DocumentStatus }>(
    `SELECT id, original_name, status FROM documents
     WHERE id = ANY($1::uuid[]) AND user_id = $2`,
    [documentIds, userId],
  );
  return result.rows.map((row) => ({ id: row.id, name: row.original_name, status: row.status }));
}

export async function createProcessingDocument(input: {
  userId: string;
  originalName: string;
  storageKey: string;
  fileSizeBytes: number;
}): Promise<DocumentRecord> {
  const result = await pool.query<DocumentRow>(
    `INSERT INTO documents (user_id, original_name, mime_type, file_size_bytes, storage_key, status)
     VALUES ($1, $2, 'application/pdf', $3, $4, 'processing')
     RETURNING id, user_id, original_name, storage_key, file_size_bytes, page_count, version,
               status, created_at, error_message`,
    [input.userId, input.originalName, input.fileSizeBytes, input.storageKey],
  );
  return toRecord(result.rows[0]);
}

export async function completeInitialProcessing(input: {
  documentId: string;
  userId: string;
  version: number;
  pageCount: number;
  embeddingModel: string;
  chunks: Array<DocumentChunkInput & { embedding: number[] }>;
}): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await insertChunks(client, input.documentId, input.userId, input.version, input.chunks);
    const result = await client.query(
      `UPDATE documents
       SET status = 'ready', page_count = $1, embedding_model = $2,
           processed_at = now(), error_message = NULL, updated_at = now()
       WHERE id = $3 AND user_id = $4 AND status = 'processing'`,
      [input.pageCount, input.embeddingModel, input.documentId, input.userId],
    );
    if (result.rowCount !== 1) throw new HttpError(409, "Document processing was interrupted. Retry the upload.");
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function markDocumentFailed(documentId: string, userId: string, safeMessage: string): Promise<void> {
  await pool.query(
    `UPDATE documents SET status = 'failed', error_message = $1, updated_at = now()
     WHERE id = $2 AND user_id = $3 AND status = 'processing'`,
    [safeMessage, documentId, userId],
  );
}

export async function completeReplacement(input: {
  document: DocumentRecord;
  originalName: string;
  storageKey: string;
  fileSizeBytes: number;
  pageCount: number;
  embeddingModel: string;
  chunks: Array<DocumentChunkInput & { embedding: number[] }>;
}): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const current = await client.query<{ version: number; storage_key: string }>(
      "SELECT version, storage_key FROM documents WHERE id = $1 AND user_id = $2 FOR UPDATE",
      [input.document.id, input.document.userId],
    );
    if (!current.rows[0]) throw new HttpError(404, "Document not found.");
    if (current.rows[0].version !== input.document.version) {
      throw new HttpError(409, "This document was replaced by another request. Reload and retry.");
    }

    await queueFileDeletionInTransaction(client, current.rows[0].storage_key);
    await client.query("DELETE FROM document_chunks WHERE document_id = $1 AND user_id = $2", [input.document.id, input.document.userId]);
    await insertChunks(client, input.document.id, input.document.userId, input.document.version + 1, input.chunks);
    const updated = await client.query(
      `UPDATE documents
       SET original_name = $1, storage_key = $2, file_size_bytes = $3, status = 'ready',
           version = version + 1, page_count = $4, embedding_model = $5,
           processed_at = now(), error_message = NULL, updated_at = now()
       WHERE id = $6 AND user_id = $7 AND version = $8`,
      [input.originalName, input.storageKey, input.fileSizeBytes, input.pageCount, input.embeddingModel,
        input.document.id, input.document.userId, input.document.version],
    );
    if (updated.rowCount !== 1) throw new HttpError(409, "This document was replaced by another request. Reload and retry.");
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function deleteDocumentForUser(documentId: string, userId: string): Promise<boolean> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const current = await client.query<{ storage_key: string }>(
      "SELECT storage_key FROM documents WHERE id = $1 AND user_id = $2 FOR UPDATE",
      [documentId, userId],
    );
    if (!current.rows[0]) {
      await client.query("ROLLBACK");
      return false;
    }
    await queueFileDeletionInTransaction(client, current.rows[0].storage_key);
    await client.query("DELETE FROM conversations WHERE user_id = $1 AND $2 = ANY(document_ids)", [userId, documentId]);
    await client.query("DELETE FROM documents WHERE id = $1 AND user_id = $2", [documentId, userId]);
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function listPendingFileDeletions(limit: number): Promise<string[]> {
  const result = await pool.query<{ storage_key: string }>(
    "SELECT storage_key FROM document_file_deletions ORDER BY created_at LIMIT $1",
    [limit],
  );
  return result.rows.map((row) => row.storage_key);
}

export async function markFileDeletionComplete(storageKey: string): Promise<void> {
  await pool.query("DELETE FROM document_file_deletions WHERE storage_key = $1", [storageKey]);
}

export async function queueFileDeletion(storageKey: string): Promise<void> {
  await pool.query("INSERT INTO document_file_deletions (storage_key) VALUES ($1) ON CONFLICT DO NOTHING", [storageKey]);
}

async function insertChunks(
  client: PoolClient,
  documentId: string,
  userId: string,
  version: number,
  chunks: Array<DocumentChunkInput & { embedding: number[] }>,
): Promise<void> {
  const batchSize = 64;
  for (let offset = 0; offset < chunks.length; offset += batchSize) {
    const batch = chunks.slice(offset, offset + batchSize);
    const values: Array<string | number> = [];
    const rows = batch.map((chunk, index) => {
      const base = index * 7;
      values.push(documentId, userId, version, chunk.pageNumber, chunk.chunkIndex, chunk.content, `[${chunk.embedding.join(",")}]`);
      return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}::vector)`;
    });
    await client.query(
      `INSERT INTO document_chunks (document_id, user_id, version, page_number, chunk_index, content, embedding)
       VALUES ${rows.join(",")}`,
      values,
    );
  }
}

async function queueFileDeletionInTransaction(client: PoolClient, storageKey: string): Promise<void> {
  await client.query("INSERT INTO document_file_deletions (storage_key) VALUES ($1) ON CONFLICT DO NOTHING", [storageKey]);
}
