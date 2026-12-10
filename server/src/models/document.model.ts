import { pool } from "../db/pool.js";

export interface DocumentSummary {
  id: string;
  name: string;
  status: "processing" | "ready" | "failed";
  fileSizeBytes: number;
  createdAt: string;
}

interface DocumentRow {
  id: string;
  original_name: string;
  status: DocumentSummary["status"];
  file_size_bytes: string;
  created_at: Date;
}

export async function listDocumentsByUser(userId: string): Promise<DocumentSummary[]> {
  const result = await pool.query<DocumentRow>(
    `SELECT id, original_name, status, file_size_bytes, created_at
     FROM documents WHERE user_id = $1 ORDER BY created_at DESC`,
    [userId],
  );
  return result.rows.map((row) => ({
    id: row.id,
    name: row.original_name,
    status: row.status,
    fileSizeBytes: Number(row.file_size_bytes),
    createdAt: row.created_at.toISOString(),
  }));
}
