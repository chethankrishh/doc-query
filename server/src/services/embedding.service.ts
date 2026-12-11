import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.js";
import { HttpError } from "../utils/http-error.js";

export const EMBEDDING_DIMENSIONS = 768;
const MAX_BATCH_SIZE = 16;
const MAX_RETRIES = 3;

function getClient(): GoogleGenAI {
  if (!env.GEMINI_API_KEY?.trim()) {
    throw new HttpError(503, "Document processing needs GEMINI_API_KEY in the server .env file.");
  }
  return new GoogleGenAI({ apiKey: env.GEMINI_API_KEY.trim() });
}

export async function embedDocumentChunks(texts: string[]): Promise<number[][]> {
  const client = getClient();
  const vectors: number[][] = [];

  for (let offset = 0; offset < texts.length; offset += MAX_BATCH_SIZE) {
    const batch = texts.slice(offset, offset + MAX_BATCH_SIZE);
    const response = await withRetry(() => client.models.embedContent({
      model: env.GEMINI_EMBEDDING_MODEL,
      contents: batch,
      config: { taskType: "RETRIEVAL_DOCUMENT", outputDimensionality: EMBEDDING_DIMENSIONS },
    }));
    const embeddings = response.embeddings?.map((embedding) => embedding.values ?? []) ?? [];

    if (embeddings.length !== batch.length || embeddings.some((values) => values.length !== EMBEDDING_DIMENSIONS)) {
      throw new HttpError(502, "Gemini returned an unexpected embedding response. No document content was replaced.");
    }
    vectors.push(...embeddings);
  }

  return vectors;
}

export async function embedQuestion(question: string): Promise<number[]> {
  const client = getClient();
  const response = await withRetry(() => client.models.embedContent({
    model: env.GEMINI_EMBEDDING_MODEL,
    contents: question,
    config: { taskType: "RETRIEVAL_QUERY", outputDimensionality: EMBEDDING_DIMENSIONS },
  }));
  const vector = response.embeddings?.[0]?.values;
  if (!vector || vector.length !== EMBEDDING_DIMENSIONS) {
    throw new HttpError(502, "Gemini returned an unexpected question embedding. Please try again.");
  }
  return vector;
}

async function withRetry<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      const status = typeof error === "object" && error !== null && "status" in error
        ? Number(error.status) : undefined;
      const retryable = status !== undefined && status >= 500 && status <= 599;
      if (!retryable || attempt >= MAX_RETRIES) {
        if (status === 429) throw new HttpError(429, geminiQuotaMessage());
        if (retryable) throw new HttpError(502, "Gemini is temporarily unavailable. Try this PDF again shortly.");
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 500 * (2 ** attempt)));
    }
  }
}

function geminiQuotaMessage(): string {
  return "Gemini quota or rate limit reached. Wait for the limit to reset, then try again. Check your active project’s model limits in Google AI Studio.";
}
