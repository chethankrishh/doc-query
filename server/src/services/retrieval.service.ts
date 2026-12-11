import { pool } from "../db/pool.js";
import { embedQuestion } from "./embedding.service.js";

export interface RetrievedChunk {
  id: string;
  sourceId: string;
  documentId: string;
  documentName: string;
  pageNumber: number;
  content: string;
  similarity: number;
}

interface RetrievedRow {
  id: string;
  document_id: string;
  original_name: string;
  page_number: number;
  content: string;
  distance: number;
}

export async function retrieveRelevantChunks(input: {
  userId: string;
  documentIds: string[];
  question: string;
  limit?: number;
}): Promise<RetrievedChunk[]> {
  const embedding = await embedQuestion(input.question);
  const result = await pool.query<RetrievedRow>(
    `SELECT chunk.id, chunk.document_id, document.original_name,
            chunk.page_number, chunk.content, (chunk.embedding <=> $3::vector) AS distance
     FROM document_chunks chunk
     JOIN documents document
       ON document.id = chunk.document_id AND document.user_id = chunk.user_id
     WHERE chunk.user_id = $1
       AND chunk.document_id = ANY($2::uuid[])
       AND document.status = 'ready'
       AND chunk.version = document.version
     ORDER BY chunk.embedding <=> $3::vector
     LIMIT $4`,
    [input.userId, input.documentIds, `[${embedding.join(",")}]`, input.limit ?? 6],
  );
  return result.rows.map((row, index) => ({
    id: row.id,
    sourceId: `S${index + 1}`,
    documentId: row.document_id,
    documentName: row.original_name,
    pageNumber: row.page_number,
    content: row.content,
    similarity: 1 - Number(row.distance),
  }));
}
