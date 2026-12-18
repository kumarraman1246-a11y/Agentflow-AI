import type {
  ConnectionTestResult,
  IntegrationRuntimeContext,
} from "../core/integration.types";
import { IntegrationError } from "../core/integration.errors";

export interface SendTelegramMessageInput {
  chatId?: string;
  text: string;
}

export interface SendTelegramMessageResult {
  ok: boolean;
  chatId: string;
  messageId: number;
  mode: "mock" | "live";
}

const mockTelegramLog: Array<SendTelegramMessageResult & { text: string }> = [];

export function getMockTelegramMessages() {
  return mockTelegramLog;
}

function getTelegramToken(ctx: IntegrationRuntimeContext): string {
  const token =
    ctx.credentials?.apiKey?.trim() ||
    ctx.credentials?.accessToken?.trim() ||
    ctx.credentials?.bearerToken?.trim();
  if (!token) {
    throw new IntegrationError(
      "CREDENTIALS_MISSING",
      "Telegram Bot Token is missing.",
    );
  }
  return token;
}

export async function testTelegramConnection(
  ctx: IntegrationRuntimeContext,
): Promise<ConnectionTestResult> {
  if (ctx.mode === "mock") {
    return {
      ok: true,
      message: "Telegram mock bot is ready.",
      accountLabel: "@AgentFlowMockBot",
    };
  }

  const token = getTelegramToken(ctx);
  const res = await fetch(`https://api.telegram.org/bot${token}/getMe`);
  const data = (await res.json()) as {
    ok?: boolean;
    result?: { username?: string };
    description?: string;
  };

  if (!res.ok || !data.ok) {
    throw new IntegrationError(
      "PROVIDER_API_ERROR",
      `Telegram getMe failed: ${data.description ?? res.status}`,
      { statusCode: res.status },
    );
  }

  const handle = data.result?.username ? `@${data.result.username}` : "Telegram Bot";
  return {
    ok: true,
    message: `Connected to Telegram bot ${handle}.`,
    accountLabel: handle,
  };
}

export async function sendTelegramMessage(
  ctx: IntegrationRuntimeContext,
  input: SendTelegramMessageInput,
): Promise<SendTelegramMessageResult> {
  const chatId =
    input.chatId?.trim() ||
    (typeof ctx.config.defaultChatId === "string"
      ? ctx.config.defaultChatId.trim()
      : "");

  if (!chatId) {
    throw new IntegrationError(
      "INVALID_INTEGRATION_CONFIG",
      "Telegram Chat ID is required (pass chatId or configure defaultChatId).",
    );
  }

  if (ctx.mode === "mock") {
    const entry: SendTelegramMessageResult & { text: string } = {
      ok: true,
      chatId,
      messageId: mockTelegramLog.length + 1,
      mode: "mock",
      text: input.text,
    };
    mockTelegramLog.push(entry);
    return {
      ok: true,
      chatId: entry.chatId,
      messageId: entry.messageId,
      mode: "mock",
    };
  }

  const token = getTelegramToken(ctx);
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: input.text.slice(0, 4096),
    }),
  });

  const data = (await res.json()) as {
    ok?: boolean;
    result?: { message_id?: number };
    description?: string;
  };

  if (!res.ok || !data.ok) {
    throw new IntegrationError(
      res.status === 429 ? "PROVIDER_RATE_LIMITED" : "PROVIDER_API_ERROR",
      `Telegram sendMessage failed: ${data.description ?? res.status}`,
      {
        statusCode: res.status,
        recoverable: res.status >= 500 || res.status === 429,
      },
    );
  }

  return {
    ok: true,
    chatId,
    messageId: data.result?.message_id ?? 0,
    mode: "live",
  };
}
