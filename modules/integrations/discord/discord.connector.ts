import type {
  ConnectionTestResult,
  IntegrationRuntimeContext,
} from "../core/integration.types";
import { IntegrationError } from "../core/integration.errors";

export interface SendDiscordMessageInput {
  content: string;
  username?: string;
}

export interface SendDiscordMessageResult {
  ok: boolean;
  mode: "mock" | "live";
  deliveredAt: string;
}

const mockDiscordLog: Array<{ content: string; username?: string; deliveredAt: string }> =
  [];

export function getMockDiscordMessages() {
  return mockDiscordLog;
}

function validateDiscordWebhookUrl(rawUrl: string): string {
  const url = rawUrl.trim();
  if (
    !url.startsWith("https://discord.com/api/webhooks/") &&
    !url.startsWith("https://discordapp.com/api/webhooks/")
  ) {
    throw new IntegrationError(
      "INVALID_INTEGRATION_CONFIG",
      "Discord Webhook URL must start with https://discord.com/api/webhooks/.",
    );
  }
  return url;
}

export async function testDiscordConnection(
  ctx: IntegrationRuntimeContext,
): Promise<ConnectionTestResult> {
  if (ctx.mode === "mock") {
    return {
      ok: true,
      message: "Discord mock connector is ready (#alerts).",
      accountLabel: "AgentFlow Mock Discord",
    };
  }

  const rawWebhook = ctx.credentials?.webhookUrl;
  if (!rawWebhook) {
    throw new IntegrationError(
      "CREDENTIALS_MISSING",
      "Discord Webhook URL is missing.",
    );
  }

  const webhookUrl = validateDiscordWebhookUrl(rawWebhook);
  const res = await fetch(webhookUrl, { method: "GET" });

  if (!res.ok) {
    throw new IntegrationError(
      "PROVIDER_API_ERROR",
      `Discord webhook check failed (${res.status}).`,
      { statusCode: res.status },
    );
  }

  const data = (await res.json()) as { name?: string; channel_id?: string };
  return {
    ok: true,
    message: `Connected to Discord webhook "${data.name ?? "Channel"}".`,
    accountLabel: data.name ?? "Discord Webhook",
  };
}

export async function sendDiscordMessage(
  ctx: IntegrationRuntimeContext,
  input: SendDiscordMessageInput,
): Promise<SendDiscordMessageResult> {
  if (ctx.mode === "mock") {
    const deliveredAt = new Date().toISOString();
    mockDiscordLog.push({
      content: input.content,
      username: input.username,
      deliveredAt,
    });
    return { ok: true, mode: "mock", deliveredAt };
  }

  const rawWebhook = ctx.credentials?.webhookUrl;
  if (!rawWebhook) {
    throw new IntegrationError(
      "CREDENTIALS_MISSING",
      "Discord Webhook URL is missing.",
    );
  }

  const webhookUrl = validateDiscordWebhookUrl(rawWebhook);
  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      content: input.content.slice(0, 2000),
      ...(input.username ? { username: input.username } : {}),
    }),
  });

  if (!res.ok) {
    throw new IntegrationError(
      res.status === 429 ? "PROVIDER_RATE_LIMITED" : "PROVIDER_API_ERROR",
      `Discord webhook delivery failed (${res.status}).`,
      {
        statusCode: res.status,
        recoverable: res.status >= 500 || res.status === 429,
      },
    );
  }

  return {
    ok: true,
    mode: "live",
    deliveredAt: new Date().toISOString(),
  };
}
