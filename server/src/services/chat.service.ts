import { findReadyDocumentsForUser } from "../models/document.model.js";
import {
  createConversation,
  deleteConversationForUser,
  getConversationHistory,
  listConversations,
  saveExchange,
} from "../models/chat.model.js";
import type { MessageRecord } from "../models/chat.model.js";
import { HttpError } from "../utils/http-error.js";
import { generateGroundedAnswer } from "./answer.service.js";
import { retrieveRelevantChunks } from "./retrieval.service.js";

export async function listUserConversations(userId: string) {
  return listConversations(userId);
}

export async function loadUserConversation(userId: string, conversationId: string) {
  const history = await getConversationHistory(userId, conversationId);
  if (!history) throw new HttpError(404, "Conversation not found.");
  return history;
}

export async function deleteUserConversation(userId: string, conversationId: string): Promise<boolean> {
  return deleteConversationForUser(userId, conversationId);
}

export async function askAboutDocuments(input: {
  userId: string;
  question: string;
  documentIds?: string[];
  conversationId?: string;
}) {
  const question = input.question.trim();
  if (!question) throw new HttpError(400, "Enter a question about your documents.");

  let conversation;
  let previousMessages: MessageRecord[] = [];
  let documentIds: string[];
  if (input.conversationId) {
    const history = await getConversationHistory(input.userId, input.conversationId);
    if (!history) throw new HttpError(404, "Conversation not found.");
    conversation = history.conversation;
    previousMessages = history.messages;
    if (input.documentIds) throw new HttpError(400, "Document selection cannot be changed for an existing conversation.");
    documentIds = conversation.documentIds;
  } else {
    documentIds = input.documentIds ?? [];
    if (documentIds.length === 0) throw new HttpError(400, "Select at least one processed document.");
    const documents = await findReadyDocumentsForUser(documentIds, input.userId);
    assertSelectedDocuments(documentIds, documents);
  }

  const documents = await findReadyDocumentsForUser(documentIds, input.userId);
  assertSelectedDocuments(documentIds, documents);

  const chunks = await retrieveRelevantChunks({
    userId: input.userId,
    documentIds,
    question,
    limit: 6,
  });
  const grounded = await generateGroundedAnswer(question, chunks, previousMessages);
  conversation ??= await createConversation(input.userId, question.slice(0, 120), documentIds);
  const messages = await saveExchange({
    userId: input.userId,
    conversationId: conversation.id,
    question,
    answer: grounded.answer,
    sources: grounded.sources,
  });
  return { conversation, messages };
}

function assertSelectedDocuments(
  requestedIds: string[],
  documents: Array<{ id: string; name: string; status: "processing" | "ready" | "failed" }>,
): void {
  if (documents.length !== requestedIds.length) throw new HttpError(404, "One or more selected documents were not found.");
  if (documents.some((document) => document.status !== "ready")) {
    throw new HttpError(409, "All selected documents must finish processing before you can chat with them.");
  }
}
