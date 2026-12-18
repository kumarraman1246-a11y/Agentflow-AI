import { z } from "zod";
import type { AgentTool } from "@/modules/agents/registry/tool.types";
import { validateExternalRestUrl } from "@/modules/integrations/custom-rest/custom-rest.connector";

const WebFetchInputSchema = z.object({
  url: z
    .string()
    .trim()
    .url("A valid public HTTPS URL is required.")
    .describe("Public HTTPS URL of a webpage, JSON endpoint, or RSS/Atom feed."),
  maxChars: z
    .number()
    .int()
    .min(500)
    .max(20_000)
    .optional()
    .default(6000)
    .describe("Maximum number of characters to return."),
});

const WebFetchOutputSchema = z.object({
  url: z.string(),
  contentType: z.string(),
  title: z.string().optional(),
  content: z.string(),
  feedItems: z
    .array(
      z.object({
        title: z.string(),
        link: z.string().optional(),
      }),
    )
    .optional(),
});

function extractHtmlTitle(html: string): string | undefined {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match?.[1]?.replace(/\s+/g, " ").trim() || undefined;
}

function stripHtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function extractRssOrAtomItems(
  xml: string,
): Array<{ title: string; link?: string }> | undefined {
  const items: Array<{ title: string; link?: string }> = [];
  const itemMatches = xml.matchAll(/<(?:item|entry)\b[^>]*>([\s\S]*?)<\/(?:item|entry)>/gi);

  for (const match of itemMatches) {
    const block = match[1] ?? "";
    const titleMatch = block.match(/<title[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
    const linkHrefMatch = block.match(/<link[^>]*href=["']([^"']+)["'][^>]*\/?>/i);
    const linkTextMatch = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
    const title = titleMatch?.[1]?.trim();
    const link = (linkHrefMatch?.[1] ?? linkTextMatch?.[1])?.trim();

    if (title) {
      items.push({ title, ...(link ? { link } : {}) });
    }
    if (items.length >= 15) break;
  }

  return items.length > 0 ? items : undefined;
}

export async function fetchPublicWebContent(
  url: string,
  maxChars = 6000,
): Promise<z.infer<typeof WebFetchOutputSchema>> {
  const parsedUrl = new URL(url);
  const safeUrl = validateExternalRestUrl(
    parsedUrl.origin,
    `${parsedUrl.pathname}${parsedUrl.search}`,
    false,
  );

  const res = await fetch(safeUrl.toString(), {
    headers: {
      "User-Agent": "AgentFlow-AI/1.0 (+https://agentflow.ai)",
      Accept: "text/html,application/xhtml+xml,application/xml,application/json,text/plain;q=0.9",
    },
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    throw new Error(`Web fetch failed with HTTP ${res.status}.`);
  }

  const contentType = res.headers.get("content-type") ?? "text/plain";
  const raw = await res.text();

  if (contentType.includes("xml") || raw.trimStart().startsWith("<?xml") || /<rss\b|<feed\b/i.test(raw.slice(0, 500))) {
    const feedItems = extractRssOrAtomItems(raw);
    return {
      url: safeUrl.toString(),
      contentType,
      title: extractHtmlTitle(raw),
      content: stripHtmlToText(raw).slice(0, maxChars),
      feedItems,
    };
  }

  if (contentType.includes("html")) {
    return {
      url: safeUrl.toString(),
      contentType,
      title: extractHtmlTitle(raw),
      content: stripHtmlToText(raw).slice(0, maxChars),
    };
  }

  return {
    url: safeUrl.toString(),
    contentType,
    content: raw.slice(0, maxChars),
  };
}

export const webFetchTool: AgentTool<
  typeof WebFetchInputSchema,
  typeof WebFetchOutputSchema
> = {
  metadata: {
    name: "web_fetch",
    description:
      "Fetch and extract clean text or RSS/Atom feed items from any public HTTPS webpage or feed URL.",
    category: "research",
    tags: ["web", "rss", "fetch", "read"],
    riskLevel: "low",
    requiredPermissions: [],
    requiresApproval: false,
  },
  inputSchema: WebFetchInputSchema,
  outputSchema: WebFetchOutputSchema,
  async execute(input) {
    return fetchPublicWebContent(input.url, input.maxChars);
  },
};
