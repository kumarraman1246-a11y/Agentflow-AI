import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { groqProvider, isGroqConfigured } from "./groq.provider";

describe("groqProvider", () => {
  const originalKey = process.env.GROQ_API_KEY;

  beforeEach(() => {
    process.env.GROQ_API_KEY = "gsk_test_123";
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalKey === undefined) {
      delete process.env.GROQ_API_KEY;
    } else {
      process.env.GROQ_API_KEY = originalKey;
    }
  });

  it("reports configuration status via isGroqConfigured", () => {
    expect(isGroqConfigured()).toBe(true);
    delete process.env.GROQ_API_KEY;
    expect(isGroqConfigured()).toBe(false);
  });

  it("generates a standardized response via Groq OpenAI-compatible API", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          model: "llama-3.3-70b-versatile",
          choices: [{ message: { content: "Hello from Groq!" } }],
          usage: { prompt_tokens: 10, completion_tokens: 4, total_tokens: 14 },
        }),
        { status: 200 },
      ),
    );

    const res = await groqProvider.generate({
      prompt: "Say hello",
      systemInstruction: "Be concise.",
      model: "llama-3.3-70b-versatile",
    });

    expect(res).toEqual({
      content: "Hello from Groq!",
      model: "llama-3.3-70b-versatile",
      provider: "groq",
      usage: { inputTokens: 10, outputTokens: 4, totalTokens: 14 },
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.groq.com/openai/v1/chat/completions",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("maps 429 rate-limit responses to AIError with statusCode 429", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("rate limit exceeded", { status: 429 }),
    );

    await expect(
      groqProvider.generate({ prompt: "Hello" }),
    ).rejects.toMatchObject({
      code: "AI_RATE_LIMITED",
      statusCode: 429,
    });
  });

  it("streams SSE delta chunks from Groq", async () => {
    const sse = [
      'data: {"choices":[{"delta":{"content":"Hello"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":" Groq!"}}]}\n\n',
      "data: [DONE]\n\n",
    ].join("");

    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(sse));
        controller.close();
      },
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(stream, { status: 200 }),
    );

    const chunks: string[] = [];
    for await (const chunk of groqProvider.generateStream!({
      prompt: "Hi",
      model: "llama-3.1-8b-instant",
    })) {
      chunks.push(chunk);
    }

    expect(chunks).toEqual(["Hello", " Groq!"]);
  });
});
