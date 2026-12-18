import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchPublicWebContent } from "./web-fetch.tool";

describe("webFetchTool", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("blocks private/localhost URLs via SSRF protection", async () => {
    await expect(
      fetchPublicWebContent("http://127.0.0.1:8080/secret"),
    ).rejects.toThrow(/HTTPS|SSRF/i);
  });

  it("extracts title and clean text from HTML pages", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        `<html><head><title>AgentFlow Docs</title><script>alert(1)</script></head><body><h1>Welcome</h1><p>Free RAG &amp; Workflows.</p></body></html>`,
        { status: 200, headers: { "content-type": "text/html" } },
      ),
    );

    const res = await fetchPublicWebContent("https://example.com/docs");
    expect(res.title).toBe("AgentFlow Docs");
    expect(res.content).toContain("Welcome Free RAG & Workflows.");
    expect(res.content).not.toContain("alert(1)");
  });

  it("extracts feed items from RSS/XML feeds", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        `<?xml version="1.0"?><rss><channel><title>Tech Feed</title><item><title>AI Update</title><link>https://example.com/1</link></item></channel></rss>`,
        { status: 200, headers: { "content-type": "application/xml" } },
      ),
    );

    const res = await fetchPublicWebContent("https://example.com/rss.xml");
    expect(res.feedItems).toEqual([
      { title: "AI Update", link: "https://example.com/1" },
    ]);
  });
});
