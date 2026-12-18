import { afterEach, describe, expect, it, vi } from "vitest";
import type { IntegrationRuntimeContext } from "./core/integration.types";
import {
  getMockSentEmails,
  readGmailEmails,
  sendGmailEmail,
  testGmailConnection,
} from "./gmail/gmail.connector";
import {
  appendGoogleSheetRows,
  readGoogleSheet,
  testGoogleSheetsConnection,
  updateGoogleSheetRange,
} from "./google-sheets/google-sheets.connector";
import {
  getMockSlackMessages,
  sendSlackNotification,
  testSlackConnection,
} from "./slack/slack.connector";
import {
  executeCustomRestRequest,
  testCustomRestConnection,
  validateExternalRestUrl,
} from "./custom-rest/custom-rest.connector";

function mockCtx(
  provider: IntegrationRuntimeContext["provider"],
  config: IntegrationRuntimeContext["config"] = {},
): IntegrationRuntimeContext {
  return {
    userId: "user-1",
    integrationId: "int-1",
    provider,
    mode: "mock",
    config,
    credentials: null,
  };
}

describe("mock integration connectors", () => {
  it("reads and sends emails in Gmail mock mode", async () => {
    const ctx = mockCtx("gmail");
    const testRes = await testGmailConnection(ctx);
    expect(testRes.ok).toBe(true);

    const inbox = await readGmailEmails(ctx, { query: "invoice", maxResults: 5 });
    expect(inbox.total).toBe(1);
    expect(inbox.messages[0]?.subject).toContain("Invoice #1042");
    expect(inbox.messages[0]?.body).toContain("PO number");

    const beforeCount = getMockSentEmails().length;
    const sent = await sendGmailEmail(ctx, {
      to: "alice@acme.example.com",
      subject: "Re: Invoice #1042",
      body: "Attached is your updated invoice.",
    });
    expect(sent.status).toBe("sent_mock");
    expect(getMockSentEmails().length).toBe(beforeCount + 1);
  });

  it("reads, appends, and updates Google Sheets in mock mode", async () => {
    const ctx = mockCtx("google_sheets");
    expect((await testGoogleSheetsConnection(ctx)).ok).toBe(true);

    const sheet = await readGoogleSheet(ctx, {
      spreadsheetId: "demo-crm",
      range: "Leads!A1:D10",
    });
    expect(sheet.values.length).toBeGreaterThanOrEqual(3);

    const appended = await appendGoogleSheetRows(ctx, {
      spreadsheetId: "custom-sheet",
      range: "Sheet1!A1:B2",
      values: [["Carol", "carol@example.com"]],
    });
    expect(appended.updatedRows).toBe(1);

    const updated = await updateGoogleSheetRange(ctx, {
      spreadsheetId: "custom-sheet",
      range: "Sheet1!A1:B2",
      values: [["Carol Updated", "carol@example.com"]],
    });
    expect(updated.updatedRows).toBe(1);

    const readBack = await readGoogleSheet(ctx, {
      spreadsheetId: "custom-sheet",
      range: "Sheet1!A1:B2",
    });
    expect(readBack.values[0]?.[0]).toBe("Carol Updated");
  });

  it("sends Slack notifications in mock mode", async () => {
    const ctx = mockCtx("slack", { defaultChannel: "#alerts" });
    expect((await testSlackConnection(ctx)).ok).toBe(true);

    const before = getMockSlackMessages().length;
    const res = await sendSlackNotification(ctx, {
      channel: "",
      message: "Workflow approval completed!",
    });
    expect(res.ok).toBe(true);
    expect(res.channel).toBe("#alerts");
    expect(getMockSlackMessages().length).toBe(before + 1);
  });

  it("executes Custom REST requests in mock mode and enforces SSRF protection", async () => {
    const ctx = mockCtx("custom_rest", {
      baseUrl: "https://api.example.com",
    });
    expect((await testCustomRestConnection(ctx)).ok).toBe(true);

    const res = await executeCustomRestRequest(ctx, {
      method: "POST",
      path: "/v1/orders",
      body: { orderId: 42 },
    });
    expect(res.ok).toBe(true);
    expect(res.status).toBe(200);

    // SSRF checks
    expect(() =>
      validateExternalRestUrl("http://169.254.169.254", "/latest/meta-data"),
    ).toThrow(/SSRF|HTTPS/i);
    expect(() =>
      validateExternalRestUrl("https://192.168.1.10", "/admin"),
    ).toThrow(/SSRF/i);
    expect(() =>
      validateExternalRestUrl("https://localhost:3000", "/api"),
    ).toThrow(/SSRF/i);
    expect(
      validateExternalRestUrl("https://api.example.com", "/v1/items").toString(),
    ).toBe("https://api.example.com/v1/items");
  });
});

describe("Gmail full body extraction", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("fetches format=full and decodes plain text and HTML bodies", async () => {
    const plainBody =
      "Hello! This is the complete email body that would otherwise be truncated in the Gmail snippet.";
    const htmlBody =
      "<div><p>Welcome to <strong>Workspace</strong>!</p><p>Your code is 637364.</p></div>";

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            messages: [
              { id: "msg-1", threadId: "t-1" },
              { id: "msg-2", threadId: "t-2" },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "msg-1",
            threadId: "t-1",
            snippet: "Hello! This is the complete...",
            payload: {
              mimeType: "multipart/alternative",
              headers: [
                { name: "From", value: "Google <no-reply@accounts.google.com>" },
                { name: "To", value: "user@example.com" },
                { name: "Subject", value: "Security alert" },
                { name: "Date", value: "Tue, 15 Dec 2026 05:28:06 GMT" },
              ],
              parts: [
                {
                  mimeType: "text/plain",
                  body: {
                    data: Buffer.from(plainBody, "utf8").toString("base64url"),
                  },
                },
              ],
            },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "msg-2",
            threadId: "t-2",
            snippet: "Welcome to Workspace!...",
            payload: {
              mimeType: "text/html",
              headers: [
                { name: "From", value: "sender@example.com" },
                { name: "To", value: "freak@yopmail.com" },
                { name: "Subject", value: "Verify your Workspace account" },
                { name: "Date", value: "Tue, 15 Dec 2026 02:40:56 +0000" },
              ],
              body: {
                data: Buffer.from(htmlBody, "utf8").toString("base64url"),
              },
            },
          }),
          { status: 200 },
        ),
      );

    const ctx: IntegrationRuntimeContext = {
      userId: "user-1",
      integrationId: "int-gmail-live",
      provider: "gmail",
      mode: "live",
      config: {},
      credentials: { accessToken: "test-access-token" },
    };

    const res = await readGmailEmails(ctx, { maxResults: 3 });

    expect(res.total).toBe(2);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/messages/msg-1?format=full"),
      expect.any(Object),
    );
    expect(res.messages[0]?.body).toBe(plainBody);
    expect(res.messages[1]?.body).toContain("Welcome to Workspace !");
    expect(res.messages[1]?.body).toContain("Your code is 637364.");
  });
});

describe("live Slack connector", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("tests connection with a Bot Token via auth.test", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, team: "AgentFlow Team" }), {
        status: 200,
      }),
    );

    const ctx: IntegrationRuntimeContext = {
      userId: "user-1",
      integrationId: "int-slack-live",
      provider: "slack",
      mode: "live",
      config: { defaultChannel: "#general" },
      credentials: { bearerToken: "xoxb-test-token" },
    };

    const res = await testSlackConnection(ctx);
    expect(res.ok).toBe(true);
    expect(res.accountLabel).toBe("AgentFlow Team");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://slack.com/api/auth.test",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer xoxb-test-token",
        }),
      }),
    );
  });

  it("validates Slack Incoming Webhook URLs", async () => {
    const ctx: IntegrationRuntimeContext = {
      userId: "user-1",
      integrationId: "int-slack-hook",
      provider: "slack",
      mode: "live",
      config: {},
      credentials: { webhookUrl: "https://evil.example.com/hook" },
    };

    await expect(testSlackConnection(ctx)).rejects.toThrow(
      "https://hooks.slack.com/",
    );
  });

  it("formats actionable error when bot is not in channel", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: false, error: "not_in_channel" }), {
        status: 200,
      }),
    );

    const ctx: IntegrationRuntimeContext = {
      userId: "user-1",
      integrationId: "int-slack-live",
      provider: "slack",
      mode: "live",
      config: {},
      credentials: { accessToken: "xoxb-test-token" },
    };

    await expect(
      sendSlackNotification(ctx, { channel: "#general", message: "Hello" }),
    ).rejects.toThrow("not in this channel");
  });

  it("resolves #general via conversations.list is_general fallback on channel_not_found", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: false, error: "channel_not_found" }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            channels: [
              { id: "C0999GENERAL", name: "all-agentflow-ai", is_general: true },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            channel: "C0999GENERAL",
            ts: "1734310000.000100",
          }),
          { status: 200 },
        ),
      );

    const ctx: IntegrationRuntimeContext = {
      userId: "user-1",
      integrationId: "int-slack-live",
      provider: "slack",
      mode: "live",
      config: {},
      credentials: { accessToken: "xoxb-test-token" },
    };

    const res = await sendSlackNotification(ctx, {
      channel: "#general",
      message: "Hello workspace!",
    });

    expect(res.ok).toBe(true);
    expect(res.channel).toBe("C0999GENERAL");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
