import type { Request, Response } from "express";
import { z } from "zod";
import { HttpError } from "../utils/http-error.js";
import { deleteUserDocument, listUserDocuments, replaceDocument, uploadDocument } from "../services/document.service.js";

export async function listDocumentsController(request: Request, response: Response): Promise<void> {
  const documents = await listUserDocuments(request.auth!.userId);
  response.status(200).json({ documents });
}

export async function uploadDocumentController(request: Request, response: Response): Promise<void> {
  const file = request.file;
  if (!file) throw new HttpError(400, "Choose a PDF file to upload.");
  const document = await uploadDocument({
    userId: request.auth!.userId,
    originalName: file.originalname,
    mimeType: file.mimetype,
    buffer: file.buffer,
  });
  response.status(201).json({ document });
}

export async function replaceDocumentController(request: Request, response: Response): Promise<void> {
  const id = z.string().uuid().safeParse(request.params.documentId);
  if (!id.success) throw new HttpError(400, "Invalid document ID.");
  const file = request.file;
  if (!file) throw new HttpError(400, "Choose a replacement PDF file.");
  const document = await replaceDocument({
    userId: request.auth!.userId,
    documentId: id.data,
    originalName: file.originalname,
    mimeType: file.mimetype,
    buffer: file.buffer,
  });
  response.status(200).json({ document });
}

export async function deleteDocumentController(request: Request, response: Response): Promise<void> {
  const id = z.string().uuid().safeParse(request.params.documentId);
  if (!id.success) throw new HttpError(400, "Invalid document ID.");
  const deleted = await deleteUserDocument(id.data, request.auth!.userId);
  if (!deleted) throw new HttpError(404, "Document not found.");
  response.status(204).end();
}
