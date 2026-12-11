import type { Request, Response } from "express";
import { z } from "zod";
import { HttpError } from "../utils/http-error.js";
import { askAboutDocuments, deleteUserConversation, listUserConversations, loadUserConversation } from "../services/chat.service.js";

const uuidSchema = z.string().uuid();
const askSchema = z.object({
  question: z.string().trim().min(1).max(2_000),
  documentIds: z.array(uuidSchema).min(1).max(10).optional(),
  conversationId: uuidSchema.optional(),
}).strict().refine((value) => !(value.conversationId && value.documentIds), {
  message: "Document selection cannot be changed for an existing conversation.",
});

export async function listConversationsController(request: Request, response: Response): Promise<void> {
  const conversations = await listUserConversations(request.auth!.userId);
  response.status(200).json({ conversations });
}

export async function getConversationController(request: Request, response: Response): Promise<void> {
  const parsedId = uuidSchema.safeParse(request.params.conversationId);
  if (!parsedId.success) throw new HttpError(400, "Invalid conversation ID.");
  const conversation = await loadUserConversation(request.auth!.userId, parsedId.data);
  response.status(200).json(conversation);
}

export async function deleteConversationController(request: Request, response: Response): Promise<void> {
  const parsedId = uuidSchema.safeParse(request.params.conversationId);
  if (!parsedId.success) throw new HttpError(400, "Invalid conversation ID.");
  const deleted = await deleteUserConversation(request.auth!.userId, parsedId.data);
  if (!deleted) throw new HttpError(404, "Conversation not found.");
  response.status(204).end();
}

export async function askController(request: Request, response: Response): Promise<void> {
  const parsed = askSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Invalid chat request.", details: parsed.error.flatten().fieldErrors });
    return;
  }
  const result = await askAboutDocuments({ userId: request.auth!.userId, ...parsed.data });
  response.status(200).json(result);
}
