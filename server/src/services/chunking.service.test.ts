import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { chunkPages } from "./chunking.service.js";

describe("chunkPages", () => {
  it("keeps short page text together and records its page number", () => {
    const chunks = chunkPages([{ pageNumber: 7, text: "  First line.\r\nSecond   line.  " }]);

    assert.deepEqual(chunks, [{
      pageNumber: 7,
      chunkIndex: 0,
      content: "First line.\nSecond line.",
    }]);
  });

  it("keeps chunks within page boundaries and indexes them consistently", () => {
    const chunks = chunkPages([
      { pageNumber: 2, text: "alpha ".repeat(500) },
      { pageNumber: 3, text: "beta ".repeat(500) },
    ]);

    assert.ok(chunks.length > 2);
    assert.deepEqual(chunks.map((chunk) => chunk.chunkIndex), chunks.map((_, index) => index));
    assert.ok(chunks.filter((chunk) => chunk.pageNumber === 2).every((chunk) => chunk.content.includes("alpha")));
    assert.ok(chunks.filter((chunk) => chunk.pageNumber === 3).every((chunk) => chunk.content.includes("beta")));
  });

  it("overlaps adjacent chunks so context near a split is retained", () => {
    const text = Array.from({ length: 800 }, (_, index) => `word${index}`).join(" ");
    const chunks = chunkPages([{ pageNumber: 1, text }]);

    assert.ok(chunks.length > 1);
    const firstWords = new Set(chunks[0].content.split(/\s+/));
    assert.ok(chunks[1].content.split(/\s+/).some((word) => firstWords.has(word)));
  });

  it("returns no chunks for blank pages", () => {
    assert.deepEqual(chunkPages([{ pageNumber: 1, text: " \n\t " }]), []);
  });
});
