import type { ExtractedPage } from "./pdf-extraction.service.js";

export interface DocumentChunkInput {
  pageNumber: number;
  chunkIndex: number;
  content: string;
}

const MAX_CHUNK_CHARACTERS = 1_600;
const OVERLAP_CHARACTERS = 220;

export function chunkPages(pages: ExtractedPage[]): DocumentChunkInput[] {
  const chunks: DocumentChunkInput[] = [];

  for (const page of pages) {
    const text = page.text.replace(/\r\n?/g, "\n").replace(/[\t ]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    let start = 0;

    while (start < text.length) {
      let end = Math.min(start + MAX_CHUNK_CHARACTERS, text.length);
      if (end < text.length) {
        const floor = start + Math.floor(MAX_CHUNK_CHARACTERS * 0.65);
        const boundary = Math.max(
          text.lastIndexOf("\n\n", end),
          text.lastIndexOf("\n", end),
          text.lastIndexOf(". ", end),
          text.lastIndexOf("? ", end),
          text.lastIndexOf("! ", end),
          text.lastIndexOf(" ", end),
        );
        if (boundary > floor) end = boundary + 1;
      }

      const content = text.slice(start, end).trim();
      if (content) chunks.push({ pageNumber: page.pageNumber, chunkIndex: chunks.length, content });
      if (end >= text.length) break;

      let nextStart = Math.max(start + 1, end - OVERLAP_CHARACTERS);
      const nextWordBoundary = text.indexOf(" ", nextStart);
      if (nextWordBoundary !== -1 && nextWordBoundary < end) nextStart = nextWordBoundary + 1;
      start = nextStart;
    }
  }

  return chunks;
}
