import { pool } from "../db/pool.js";
import { HttpError } from "../utils/http-error.js";
import type { RetrievedChunk } from "../services/retrieval.service.js";
import type { CitationSource } from "../services/answer.service.js";

export interface ConversationRecord {
  id: string;
  title: string;
  documentIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface MessageRecord {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources: CitationSource[];
  createdAt: string;
}

interface ConversationRow {
  id: string;
  title: string;
  document_ids: string[];
  created_at: Date;
  updated_at: Date;
}

interface MessageRow {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources: CitationSource[];
  created_at: Date;
}

export async function listConversations(userId: string) {
  const result = await pool.query<ConversationRow & { preview: string }>(
    `SELECT c.id, c.title, c.document_ids, c.created_at, c.updated_at,
            COALESCE(last_message.content, '') AS preview
     FROM conversations c
     LEFT JOIN LATERAL (
       SELECT content FROM messages WHERE conversation_id = c.id AND user_id = c.user_id
       ORDER BY created_at DESC, id DESC LIMIT 1
     ) last_message ON true
     WHERE c.user_id = $1 ORDER BY c.updated_at DESC LIMIT 50`,
    [userId],
  );
  return result.rows.map((row) => ({ ...toConversation(row), preview: row.preview }));
}

export async function createConversation(userId: string, title: string, documentIds: string[]): Promise<ConversationRecord> {
  const result = await pool.query<ConversationRow>(
    `INSERT INTO conversations (user_id, title, document_ids)
     VALUES ($1, $2, $3::uuid[])
     RETURNING id, title, document_ids, created_at, updated_at`,
    [userId, title, documentIds],
  );
  return toConversation(result.rows[0]);
}

export async function getConversation(userId: string, conversationId: string): Promise<ConversationRecord | null> {
  const result = await pool.query<ConversationRow>(
    `SELECT id, title, document_ids, created_at, updated_at
     FROM conversations WHERE id = $1 AND user_id = $2`,
    [conversationId, userId],
  );
  return result.rows[0] ? toConversation(result.rows[0]) : null;
}

export async function deleteConversationForUser(userId: string, conversationId: string): Promise<boolean> {
  const result = await pool.query(
    "DELETE FROM conversations WHERE id = $1 AND user_id = $2",
    [conversationId, userId],
  );
  return result.rowCount === 1;
}

export async function getConversationHistory(userId: string, conversationId: string) {
  const conversation = await getConversation(userId, conversationId);
  if (!conversation) return null;
  const result = await pool.query<MessageRow>(
    `SELECT id, role, content, sources, created_at FROM (
       SELECT id, role, content, sources, created_at
       FROM messages WHERE conversation_id = $1 AND user_id = $2
       ORDER BY created_at DESC, id DESC LIMIT 200
     ) recent_messages ORDER BY created_at, id`,
    [conversationId, userId],
  );
  return { conversation, messages: result.rows.map(toMessage) };
}

export async function saveExchange(input: {
  userId: string;
  conversationId: string;
  question: string;
  answer: string;
  sources: CitationSource[];
}): Promise<MessageRecord[]> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const conversation = await client.query(
      "SELECT 1 FROM conversations WHERE id = $1 AND user_id = $2 FOR UPDATE",
      [input.conversationId, input.userId],
    );
    if (conversation.rowCount !== 1) throw new HttpError(404, "Conversation not found.");

    const question = await client.query<MessageRow>(
      `INSERT INTO messages (conversation_id, user_id, role, content)
       VALUES ($1, $2, 'user', $3) RETURNING id, role, content, sources, created_at`,
      [input.conversationId, input.userId, input.question],
    );
    const answer = await client.query<MessageRow>(
      `INSERT INTO messages (conversation_id, user_id, role, content, sources)
       VALUES ($1, $2, 'assistant', $3, $4::jsonb)
       RETURNING id, role, content, sources, created_at`,
      [input.conversationId, input.userId, input.answer, JSON.stringify(input.sources)],
    );
    await client.query("UPDATE conversations SET updated_at = now() WHERE id = $1 AND user_id = $2", [input.conversationId, input.userId]);
    await client.query("COMMIT");
    return [toMessage(question.rows[0]), toMessage(answer.rows[0])];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

function toConversation(row: ConversationRow): ConversationRecord {
  return {
    id: row.id,
    title: row.title,
    documentIds: row.document_ids,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

function toMessage(row: MessageRow): MessageRecord {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    sources: row.sources ?? [],
    createdAt: row.created_at.toISOString(),
  };
}
