export interface ExtractedPage {
  pageNumber: number;
  text: string;
}

export interface ExtractedPdf {
  pageCount: number;
  pages: ExtractedPage[];
}

const MAX_EXTRACTED_CHARACTERS = 3_200_000;

export async function extractPdfText(buffer: Buffer): Promise<ExtractedPdf> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    verbosity: 0,
  });
  const pdf = await task.promise;

  try {
    if (pdf.numPages > 2_000) throw new Error("PDF page limit exceeded.");
    const pages: ExtractedPage[] = [];
    let extractedCharacters = 0;

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const textContent = await page.getTextContent();
      let text = "";
      let previousRight = 0;

      for (const item of textContent.items) {
        if (!("str" in item)) continue;
        const currentX = item.transform[4];
        const gap = currentX - previousRight;

        if (text && !text.endsWith(" ") && !text.endsWith("\n") && item.str && !/^\s/.test(item.str)) {
          text += gap > 18 ? " | " : " ";
        }
        text += item.str;
        previousRight = currentX + item.width;
        if (item.hasEOL) {
          text += "\n";
          previousRight = 0;
        }
      }

      text = text.replace(/[\t ]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
      extractedCharacters += text.length;
      if (extractedCharacters > MAX_EXTRACTED_CHARACTERS) throw new Error("PDF text limit exceeded.");
      if (text) pages.push({ pageNumber, text });
      page.cleanup();
    }

    if (extractedCharacters === 0) throw new Error("No readable text was found.");

    return { pageCount: pdf.numPages, pages };
  } finally {
    await task.destroy();
  }
}
