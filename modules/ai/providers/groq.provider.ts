import "server-only";

import { groqConfig } from "@/modules/ai/config/ai.config";
import { AIError } from "@/modules/ai/utils/ai-error";
import type {
  AIProvider,
  AIRequest,
  AIResponse,
} from "@/modules/ai/types/ai.types";

function getGroqApiKey(): string {
  const key = process.env.GROQ_API_KEY?.trim();
  if (!key) {
    throw new AIError(
      "GROQ_API_KEY is not configured in environment variables.",
      "AI_PROVIDER_NOT_CONFIGURED",
      503,
    );
  }
  return key;
}

export function isGroqConfigured(): boolean {
  return Boolean(process.env.GROQ_API_KEY?.trim());
}

function resolveGroqModel(requestedModel?: string): string {
  const trimmed = requestedModel?.trim();
  if (
    trimmed &&
    groqConfig.supportedModels.includes(
      trimmed as (typeof groqConfig.supportedModels)[number],
    )
  ) {
    return trimmed;
  }
  return process.env.GROQ_MODEL?.trim() || groqConfig.defaultModel;
}

function buildGroqMessages(request: AIRequest) {
  const messages: Array<{ role: "system" | "user"; content: string }> = [];
  if (request.systemInstruction?.trim()) {
    messages.push({ role: "system", content: request.systemInstruction });
  }
  messages.push({ role: "user", content: request.prompt });
  return messages;
}

function mapGroqHttpError(status: number, bodyText: string): AIError {
  if (status === 429) {
    return new AIError(
      "Groq free-tier rate limit reached. Please retry shortly.",
      "AI_RATE_LIMITED",
      429,
    );
  }
  if (status === 401 || status === 403) {
    return new AIError(
      "Groq API key is invalid or unauthorized.",
      "AI_AUTH_ERROR",
      401,
    );
  }
  return new AIError(
    `Groq API error (${status}): ${bodyText.slice(0, 200)}`,
    "AI_PROVIDER_ERROR",
    status >= 500 ? 502 : status,
  );
}

export const groqProvider: AIProvider = {
  async generate(request: AIRequest): Promise<AIResponse> {
    const apiKey = getGroqApiKey();
    const model = resolveGroqModel(request.model);

    const res = await fetch(`${groqConfig.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: buildGroqMessages(request),
        ...(request.temperature !== undefined && {
          temperature: request.temperature,
        }),
        ...(request.maxOutputTokens !== undefined && {
          max_tokens: request.maxOutputTokens,
        }),
        ...(request.responseFormat === "json" && {
          response_format: { type: "json_object" },
        }),
      }),
      signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok) {
      const errorText = await res.text().catch(() => "");
      throw mapGroqHttpError(res.status, errorText);
    }

    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: {
        prompt_tokens?: number;
        completion_tokens?: number;
        total_tokens?: number;
      };
      model?: string;
    };

    return {
      content: payload.choices?.[0]?.message?.content ?? "",
      model: payload.model ?? model,
      provider: "groq",
      usage: payload.usage
        ? {
            inputTokens: payload.usage.prompt_tokens,
            outputTokens: payload.usage.completion_tokens,
            totalTokens: payload.usage.total_tokens,
          }
        : undefined,
    };
  },

  async *generateStream(request: AIRequest): AsyncIterable<string> {
    const apiKey = getGroqApiKey();
    const model = resolveGroqModel(request.model);

    const res = await fetch(`${groqConfig.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: buildGroqMessages(request),
        stream: true,
        ...(request.temperature !== undefined && {
          temperature: request.temperature,
        }),
        ...(request.maxOutputTokens !== undefined && {
          max_tokens: request.maxOutputTokens,
        }),
        ...(request.responseFormat === "json" && {
          response_format: { type: "json_object" },
        }),
      }),
      signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok || !res.body) {
      const errorText = await res.text().catch(() => "");
      throw mapGroqHttpError(res.status, errorText);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trim();
        if (!data || data === "[DONE]") continue;

        try {
          const parsed = JSON.parse(data) as {
            choices?: Array<{ delta?: { content?: string } }>;
          };
          const delta = parsed.choices?.[0]?.delta?.content;
          if (delta) {
            yield delta;
          }
        } catch {
          // Ignore malformed SSE keep-alive chunks
        }
      }
    }
  },
};
