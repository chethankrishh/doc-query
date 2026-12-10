import type { Request, Response } from "express";
import { listDocumentsByUser } from "../models/document.model.js";

export async function listDocumentsController(request: Request, response: Response): Promise<void> {
  const documents = await listDocumentsByUser(request.auth!.userId);
  response.status(200).json({ documents });
}
