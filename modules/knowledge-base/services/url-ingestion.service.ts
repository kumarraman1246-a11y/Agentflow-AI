import "server-only";

import { fetchPublicWebContent } from "@/modules/agents/tools/web-fetch/web-fetch.tool";
import { uploadAndProcessDocument } from "./document-upload.service";
import type { DocumentRecord } from "../types/document.types";

export interface IngestUrlDocumentInput {
  userId: string;
  workspaceId: string;
  url: string;
}

/**
 * Fetches a public HTTPS webpage (with SSRF protection), extracts clean text,
 * and indexes it into the Knowledge Base using free local HuggingFace embeddings.
 */
export async function ingestUrlIntoKnowledgeBase(
  input: IngestUrlDocumentInput,
): Promise<DocumentRecord> {
  const fetched = await fetchPublicWebContent(input.url, 20_000);

  if (!fetched.content.trim()) {
    throw new Error("The URL did not contain extractable text content.");
  }

  const parsedUrl = new URL(fetched.url);
  const safeHost = parsedUrl.hostname.replace(/[^a-zA-Z0-9.-]/g, "_");
  const safePath = parsedUrl.pathname
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
  const fileName = safePath ? `${safeHost}_${safePath}.txt` : `${safeHost}.txt`;

  const body = [
    fetched.title ? `Title: ${fetched.title}` : null,
    `Source URL: ${fetched.url}`,
    "",
    fetched.content,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");

  return uploadAndProcessDocument({
    userId: input.userId,
    workspaceId: input.workspaceId,
    fileName,
    declaredMimeType: "text/plain",
    buffer: Buffer.from(body, "utf8"),
  });
}
