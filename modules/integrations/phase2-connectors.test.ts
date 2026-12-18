import { afterEach, describe, expect, it, vi } from "vitest";
import type { IntegrationRuntimeContext } from "./core/integration.types";
import {
  getMockDiscordMessages,
  sendDiscordMessage,
  testDiscordConnection,
} from "./discord/discord.connector";
import {
  getMockTelegramMessages,
  sendTelegramMessage,
  testTelegramConnection,
} from "./telegram/telegram.connector";
import {
  createGithubIssue,
  listGithubIssues,
  testGithubConnection,
} from "./github/github.connector";

function ctx(
  provider: IntegrationRuntimeContext["provider"],
  mode: "mock" | "live" = "mock",
  config: IntegrationRuntimeContext["config"] = {},
  credentials: IntegrationRuntimeContext["credentials"] = null,
): IntegrationRuntimeContext {
  return {
    userId: "user-1",
    integrationId: `int-${provider}`,
    provider,
    mode,
    config,
    credentials,
  };
}

describe("Phase 2 free connectors (Discord, Telegram, GitHub)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("supports Discord mock mode and validates webhook URLs in live mode", async () => {
    const mock = ctx("discord");
    expect((await testDiscordConnection(mock)).ok).toBe(true);
    const before = getMockDiscordMessages().length;
    const sent = await sendDiscordMessage(mock, { content: "Deploy done!" });
    expect(sent.ok).toBe(true);
    expect(getMockDiscordMessages().length).toBe(before + 1);

    const badLive = ctx("discord", "live", {}, { webhookUrl: "https://evil.com/hook" });
    await expect(testDiscordConnection(badLive)).rejects.toThrow(
      "https://discord.com/api/webhooks/",
    );
  });

  it("supports Telegram mock mode and live sendMessage", async () => {
    const mock = ctx("telegram", "mock", { defaultChatId: "12345" });
    expect((await testTelegramConnection(mock)).ok).toBe(true);
    const before = getMockTelegramMessages().length;
    const sent = await sendTelegramMessage(mock, { text: "Hello Telegram!" });
    expect(sent.ok).toBe(true);
    expect(sent.chatId).toBe("12345");
    expect(getMockTelegramMessages().length).toBe(before + 1);

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, result: { username: "MyBot" } }), {
        status: 200,
      }),
    );
    const live = ctx("telegram", "live", {}, { apiKey: "123:abc" });
    const testRes = await testTelegramConnection(live);
    expect(testRes.ok).toBe(true);
    expect(testRes.accountLabel).toBe("@MyBot");
    expect(fetchMock).toHaveBeenCalledWith("https://api.telegram.org/bot123:abc/getMe");
  });

  it("supports GitHub mock mode and live issue listing/creation", async () => {
    const mock = ctx("github");
    expect((await testGithubConnection(mock)).ok).toBe(true);
    const listed = await listGithubIssues(mock, {});
    expect(listed.total).toBe(1);
    const created = await createGithubIssue(mock, { title: "New bug" });
    expect(created.title).toBe("New bug");
    expect(created.mode).toBe("mock");
  });
});
