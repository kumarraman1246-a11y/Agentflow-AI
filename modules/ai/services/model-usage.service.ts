import "server-only";

import { withUser } from "@/lib/security/with-user";

export interface RecordModelUsageInput {
  userId: string;
  workspaceId?: string | null;
  conversationId?: string | null;
  executionId?: string | null;
  nodeId?: string | null;
  provider: string;
  model: string;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  durationMs: number;
  status?: "success" | "error";
  errorCategory?: string | null;
}

export interface ExtractedTokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

/**
 * Safely extracts token usage counts from LangChain AIMessage `usage_metadata`
 * or response metadata objects.
 */
export function extractTokenUsageFromMessages(
  messages: unknown[],
): ExtractedTokenUsage {
  let promptTokens = 0;
  let completionTokens = 0;
  let totalTokens = 0;

  for (const msg of messages) {
    if (typeof msg !== "object" || msg === null) {
      continue;
    }

    const record = msg as Record<string, unknown>;
    const usage =
      (typeof record.usage_metadata === "object" && record.usage_metadata !== null
        ? (record.usage_metadata as Record<string, unknown>)
        : undefined) ??
      (typeof record.response_metadata === "object" &&
      record.response_metadata !== null &&
      typeof (record.response_metadata as Record<string, unknown>).usage_metadata === "object"
        ? ((record.response_metadata as Record<string, unknown>).usage_metadata as Record<string, unknown>)
        : undefined);

    if (!usage) {
      continue;
    }

    const input = Number(usage.input_tokens ?? usage.prompt_tokens ?? 0);
    const output = Number(usage.output_tokens ?? usage.completion_tokens ?? 0);
    const total = Number(usage.total_tokens ?? input + output);

    if (Number.isFinite(input) && input > 0) promptTokens += input;
    if (Number.isFinite(output) && output > 0) completionTokens += output;
    if (Number.isFinite(total) && total > 0) totalTokens += total;
  }

  return {
    promptTokens,
    completionTokens,
    totalTokens: totalTokens || promptTokens + completionTokens,
  };
}

/**
 * Persists a model usage log record. Best-effort: failures are logged but never
 * interrupt primary execution.
 */
export async function recordModelUsage(
  input: RecordModelUsageInput,
): Promise<void> {
  try {
    const promptTokens = Math.max(0, Math.round(input.promptTokens ?? 0));
    const completionTokens = Math.max(0, Math.round(input.completionTokens ?? 0));
    const totalTokens = Math.max(
      0,
      Math.round(input.totalTokens ?? promptTokens + completionTokens),
    );
    const durationMs = Math.max(0, Math.round(input.durationMs));

    await withUser(input.userId, async (tx) => {
      await tx.model_usage_logs.create({
        data: {
          user_id: input.userId,
          workspace_id: input.workspaceId ?? null,
          conversation_id: input.conversationId ?? null,
          execution_id: input.executionId ?? null,
          node_id: input.nodeId ?? null,
          provider: input.provider,
          model: input.model,
          prompt_tokens: promptTokens,
          completion_tokens: completionTokens,
          total_tokens: totalTokens,
          duration_ms: durationMs,
          status: input.status ?? "success",
          error_category: input.errorCategory ?? null,
        },
      });
    });
  } catch (error) {
    console.error("[model-usage] Failed to record model usage:", error);
  }
}
