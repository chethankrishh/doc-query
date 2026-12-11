const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

export interface SessionUser {
  id: string;
  email: string;
  createdAt?: string;
}

export interface DocumentSummary {
  id: string;
  name: string;
  status: "processing" | "ready" | "failed";
  fileSizeBytes: number;
  pageCount: number | null;
  version: number;
  createdAt: string;
  errorMessage: string | null;
}

export interface CitationSource {
  sourceId: string;
  documentId: string;
  documentName: string;
  pageNumber: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources: CitationSource[];
  createdAt: string;
}

export interface ConversationSummary {
  id: string;
  title: string;
  documentIds: string[];
  createdAt: string;
  updatedAt: string;
  preview: string;
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      credentials: "include",
      headers: { "Content-Type": "application/json", ...init.headers },
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Could not reach the Docquery API. Check that the server is running.", 0);
  }

  const payload = await response.json().catch(() => ({})) as { error?: string };
  if (!response.ok) throw new ApiError(payload.error ?? "The request could not be completed.", response.status);
  return payload as T;
}

export async function uploadApiFile<T>(path: string, file: File, method: "POST" | "PUT" = "POST"): Promise<T> {
  const formData = new FormData();
  formData.set("file", file);
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      body: formData,
      credentials: "include",
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Could not reach the Docquery API. Check that the server is running.", 0);
  }

  const payload = await response.json().catch(() => ({})) as { error?: string };
  if (!response.ok) throw new ApiError(payload.error ?? "The upload could not be completed.", response.status);
  return payload as T;
}
