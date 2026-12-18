import type {
  ConnectionTestResult,
  IntegrationRuntimeContext,
} from "../core/integration.types";
import { IntegrationError } from "../core/integration.errors";

export interface SendSlackNotificationInput {
  channel: string;
  message: string;
}

export interface SendSlackNotificationResult {
  ok: boolean;
  channel: string;
  ts: string;
  mode: "mock" | "live";
}

const mockSlackLog: Array<SendSlackNotificationResult & { message: string }> =
  [];

export function getMockSlackMessages() {
  return mockSlackLog;
}

function resolveSlackToken(ctx: IntegrationRuntimeContext): string | undefined {
  return (
    ctx.credentials?.accessToken?.trim() ||
    ctx.credentials?.bearerToken?.trim() ||
    undefined
  );
}

function formatSlackApiError(errorCode: string | undefined, status: number): string {
  switch (errorCode) {
    case "not_in_channel":
      return "Slack bot is not in this channel. Invite the app with /invite @YourBot or use a public channel with chat:write.public.";
    case "channel_not_found":
      return "Slack channel not found. Check the channel name (e.g. #general) or channel ID (e.g. C01234567).";
    case "invalid_auth":
    case "token_revoked":
      return `Slack token is invalid or revoked (${errorCode}). Please reconnect Slack.`;
    case "missing_scope":
      return "Slack token is missing required scope (chat:write). Reconnect with chat:write and chat:write.public.";
    default:
      return `Slack API error: ${errorCode ?? status}`;
  }
}

export async function testSlackConnection(
  ctx: IntegrationRuntimeContext,
): Promise<ConnectionTestResult> {
  if (ctx.mode === "mock") {
    return {
      ok: true,
      message: "Slack mock connector is ready (#general, #alerts).",
      accountLabel: "AgentFlow Mock Workspace",
    };
  }

  if (ctx.credentials?.webhookUrl) {
    const webhookUrl = ctx.credentials.webhookUrl.trim();
    if (!webhookUrl.startsWith("https://hooks.slack.com/")) {
      throw new IntegrationError(
        "INVALID_INTEGRATION_CONFIG",
        "Slack Webhook URL must start with https://hooks.slack.com/.",
      );
    }
    return {
      ok: true,
      message: "Slack Incoming Webhook URL is configured.",
      accountLabel: "Incoming Webhook",
    };
  }

  const token = resolveSlackToken(ctx);
  if (!token) {
    throw new IntegrationError(
      "CREDENTIALS_MISSING",
      "Slack Bot Token or Webhook URL is missing.",
    );
  }

  const res = await fetch("https://slack.com/api/auth.test", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  const data = (await res.json()) as {
    ok?: boolean;
    team?: string;
    error?: string;
  };

  if (!res.ok || !data.ok) {
    throw new IntegrationError(
      "PROVIDER_API_ERROR",
      formatSlackApiError(data.error, res.status),
      { statusCode: res.status },
    );
  }

  return {
    ok: true,
    message: `Connected to Slack workspace "${data.team ?? "Workspace"}".`,
    accountLabel: data.team,
  };
}

function isSlackChannelId(channel: string): boolean {
  return /^[CGD][A-Z0-9]{6,}$/.test(channel);
}

async function resolveSlackChannelId(
  token: string,
  channelName: string,
): Promise<string | null> {
  const cleanName = channelName.replace(/^#/, "").trim().toLowerCase();
  if (!cleanName) return null;

  try {
    const res = await fetch(
      "https://slack.com/api/conversations.list?types=public_channel,private_channel&exclude_archived=true&limit=200",
      {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      ok?: boolean;
      channels?: Array<{ id?: string; name?: string; is_general?: boolean }>;
    };
    if (!data.ok || !Array.isArray(data.channels)) return null;

    const match =
      data.channels.find((c) => c.name?.toLowerCase() === cleanName) ??
      (cleanName === "general"
        ? data.channels.find((c) => c.is_general === true)
        : undefined);

    return match?.id ?? null;
  } catch {
    return null;
  }
}

async function postSlackMessage(
  token: string,
  channel: string,
  text: string,
): Promise<{
  res: Response;
  data: { ok?: boolean; channel?: string; ts?: string; error?: string };
}> {
  const res = await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ channel, text }),
  });

  const data = (await res.json()) as {
    ok?: boolean;
    channel?: string;
    ts?: string;
    error?: string;
  };

  return { res, data };
}

export async function sendSlackNotification(
  ctx: IntegrationRuntimeContext,
  input: SendSlackNotificationInput,
): Promise<SendSlackNotificationResult> {
  const channel =
    input.channel.trim() ||
    (typeof ctx.config.defaultChannel === "string"
      ? ctx.config.defaultChannel
      : "#general");

  if (ctx.mode === "mock") {
    const entry = {
      ok: true,
      channel,
      ts: `${Date.now() / 1000}`,
      mode: "mock" as const,
      message: input.message,
    };
    mockSlackLog.push(entry);
    return {
      ok: entry.ok,
      channel: entry.channel,
      ts: entry.ts,
      mode: entry.mode,
    };
  }

  if (ctx.credentials?.webhookUrl) {
    const webhookUrl = ctx.credentials.webhookUrl.trim();
    if (!webhookUrl.startsWith("https://hooks.slack.com/")) {
      throw new IntegrationError(
        "INVALID_INTEGRATION_CONFIG",
        "Slack Webhook URL must start with https://hooks.slack.com/.",
      );
    }

    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: input.message }),
    });

    if (!res.ok) {
      throw new IntegrationError(
        res.status === 429 ? "PROVIDER_RATE_LIMITED" : "PROVIDER_API_ERROR",
        `Slack webhook delivery failed (${res.status}).`,
        { statusCode: res.status, recoverable: res.status >= 500 || res.status === 429 },
      );
    }

    return {
      ok: true,
      channel,
      ts: `${Date.now() / 1000}`,
      mode: "live",
    };
  }

  const token = resolveSlackToken(ctx);
  if (!token) {
    throw new IntegrationError(
      "CREDENTIALS_MISSING",
      "Slack Bot Token or Webhook URL is missing.",
    );
  }

  let { res, data } = await postSlackMessage(token, channel, input.message);

  if (
    (!res.ok || !data.ok) &&
    data.error === "channel_not_found" &&
    !isSlackChannelId(channel)
  ) {
    const resolvedId = await resolveSlackChannelId(token, channel);
    if (resolvedId) {
      ({ res, data } = await postSlackMessage(
        token,
        resolvedId,
        input.message,
      ));
    }
  }

  if (!res.ok || !data.ok) {
    throw new IntegrationError(
      res.status === 429 ? "PROVIDER_RATE_LIMITED" : "PROVIDER_API_ERROR",
      formatSlackApiError(data.error, res.status),
      { statusCode: res.status, recoverable: res.status >= 500 || res.status === 429 },
    );
  }

  return {
    ok: true,
    channel: data.channel ?? channel,
    ts: data.ts ?? `${Date.now() / 1000}`,
    mode: "live",
  };
}
