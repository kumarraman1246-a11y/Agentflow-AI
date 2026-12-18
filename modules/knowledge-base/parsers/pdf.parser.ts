import type {
  ExtractedDocument,
  ExtractedPage,
} from "@/modules/knowledge-base/types/document.types";

function ensureDomMatrixPolyfill(): void {
  const g = globalThis as unknown as { DOMMatrix?: unknown };
  if (typeof g.DOMMatrix === "undefined") {
    g.DOMMatrix = class DOMMatrix {
      a = 1;
      b = 0;
      c = 0;
      d = 1;
      e = 0;
      f = 0;
      is2D = true;
      isIdentity = true;
    };
  }
}

function normalizePdfText(rawText: string): string {
  return rawText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Extracts text per page from a PDF buffer using `pdf-parse` v2 (`PDFParse`).
 */
export async function parsePdfBuffer(
  buffer: Buffer,
): Promise<ExtractedDocument> {
  if (!buffer || buffer.length === 0) {
    throw new Error("PDF buffer is empty.");
  }

  ensureDomMatrixPolyfill();
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: buffer });

  try {
    const textResult = await parser.getText();
    const pages: ExtractedPage[] = (textResult.pages ?? [])
      .map((page) => ({
        pageNumber: page.num,
        text: normalizePdfText(page.text ?? ""),
      }))
      .filter((page) => page.text.length > 0);

    const rawFallbackText = (textResult.text ?? "")
      .replace(/--\s*\d+\s+of\s+\d+\s*--/g, "")
      .trim();

    const fullText = normalizePdfText(
      pages.map((p) => p.text).join("\n\n") || rawFallbackText,
    );

    if (!fullText) {
      throw new Error(
        "No extractable text found in PDF document. This PDF appears to be scanned or image-based.",
      );
    }

    const normalizedPages =
      pages.length > 0 ? pages : [{ pageNumber: 1, text: fullText }];

    return {
      mimeType: "application/pdf",
      pageCount: textResult.total || normalizedPages.length,
      fullText,
      pages: normalizedPages,
      metadata: {
        totalPages: textResult.total || normalizedPages.length,
      },
    };
  } finally {
    await parser.destroy().catch(() => {});
  }
}
