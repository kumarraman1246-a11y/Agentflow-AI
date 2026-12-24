import { z } from "zod";
import { loadCachedSpreadsheet } from "@/modules/knowledge-base/parsers/spreadsheet-cache";
import { IntegrationError } from "../core/integration.errors";

import { createIntegrationTool } from "../adapters/create-integration-tool";
import {
  readGmailEmails,
  sendGmailEmail,
} from "../gmail/gmail.connector";
import {
  appendGoogleSheetRows,
  readGoogleSheet,
  updateGoogleSheetRange,
} from "../google-sheets/google-sheets.connector";
import { sendSlackNotification } from "../slack/slack.connector";
import { executeCustomRestRequest } from "../custom-rest/custom-rest.connector";
import { sendDiscordMessage } from "../discord/discord.connector";
import { sendTelegramMessage } from "../telegram/telegram.connector";
import {
  createGithubIssue,
  listGithubIssues,
} from "../github/github.connector";

const OptionalIntegrationId = z
  .string()
  .uuid()
  .optional()
  .describe("Optional specific integration connection ID.");

export const gmailReadEmailsTool = createIntegrationTool({
  name: "gmail_read_emails",
  description:
    "Read and search recent emails from the connected Gmail account, returning full email body content and headers.",
  provider: "gmail",
  tags: ["gmail", "email", "read"],
  riskLevel: "low",
  requiredPermissions: ["integrations:gmail:read"],
  requiresApproval: false,
  inputSchema: z.object({
    integrationId: OptionalIntegrationId,
    query: z.string().optional().describe("Search query (e.g. 'invoice' or 'from:alice')."),
    maxResults: z.number().int().min(1).max(20).optional().default(5),
  }),
  outputSchema: z.object({
    messages: z.array(
      z.object({
        id: z.string(),
        threadId: z.string(),
        from: z.string(),
        to: z.string(),
        subject: z.string(),
        snippet: z.string(),
        body: z.string(),
        receivedAt: z.string(),
      }),
    ),
    total: z.number().int(),
  }),
  handler: (ctx, input) => readGmailEmails(ctx, input),
});

export const gmailSendEmailTool = createIntegrationTool({
  name: "gmail_send_email",
  description:
    "Send an email via the connected Gmail account. Always requires human approval.",
  provider: "gmail",
  tags: ["gmail", "email", "write"],
  riskLevel: "high",
  requiredPermissions: ["integrations:gmail:send"],
  requiresApproval: true,
  inputSchema: z.object({
    integrationId: OptionalIntegrationId,
    to: z.string().trim().email("Recipient must be a valid email address."),
    subject: z.string().trim().min(1, "Subject is required.").max(255),
    body: z.string().trim().min(1, "Email body is required."),
    cc: z.string().trim().email().optional(),
  }),
  outputSchema: z.object({
    messageId: z.string(),
    threadId: z.string(),
    status: z.enum(["sent", "sent_mock"]),
    to: z.string(),
    subject: z.string(),
  }),
  handler: (ctx, input) => sendGmailEmail(ctx, input),
});

const SheetInputCellValue = z
  .string()
  .describe("Cell value as text (numbers and booleans are auto-parsed by Google Sheets).");

export const sheetsReadRangeTool = createIntegrationTool({
  name: "sheets_read_range",
  description:
    "Read cell values from a connected Google Sheets spreadsheet.",
  provider: "google_sheets",
  tags: ["google_sheets", "spreadsheet", "read"],
  riskLevel: "low",
  requiredPermissions: ["integrations:sheets:read"],
  requiresApproval: false,
  inputSchema: z.object({
    integrationId: OptionalIntegrationId,
    spreadsheetId: z.string().min(1, "spreadsheetId is required."),
    range: z.string().min(1, "A1 notation range is required (e.g. 'Leads!A1:D10')."),
  }),
  outputSchema: z.object({
    spreadsheetId: z.string(),
    range: z.string(),
    values: z.array(z.array(z.union([z.string(), z.number(), z.boolean()]))),
  }),
  handler: (ctx, input) => readGoogleSheet(ctx, input),
});

export const sheetsImportSpreadsheetTool = createIntegrationTool({
  name: "sheets_import_spreadsheet",
  description:
    "Import all rows from an uploaded Excel/CSV file (identified by `spreadsheetFileId`) directly into a connected Google Sheets spreadsheet. Requires human approval.",
  provider: "google_sheets",
  tags: ["google_sheets", "spreadsheet", "excel", "import", "write"],
  riskLevel: "high",
  requiredPermissions: ["integrations:sheets:write"],
  requiresApproval: true,
  inputSchema: z.object({
    integrationId: OptionalIntegrationId,
    spreadsheetId: z.string().min(1),
    range: z.string().min(1).default("Sheet1!A1"),
    spreadsheetFileId: z.string().min(1),
    sheetName: z.string().min(1).optional(),
  }),
  outputSchema: z.object({
    spreadsheetId: z.string(),
    updatedRange: z.string(),
    updatedRows: z.number().int(),
  }),
  handler: async (ctx, input) => {
    const cached = loadCachedSpreadsheet(ctx.userId, input.spreadsheetFileId);
    if (!cached) {
      throw new IntegrationError(
        "INVALID_INTEGRATION_CONFIG",
        `Uploaded spreadsheet "${input.spreadsheetFileId}" was not found or expired. Please re-attach the Excel file.`,
      );
    }

    const targetSheet = input.sheetName
      ? cached.sheets.find(
          (s) => s.name.toLowerCase() === input.sheetName!.toLowerCase(),
        ) ?? cached.sheets[0]
      : cached.sheets[0];

    if (!targetSheet) {
      throw new IntegrationError(
        "INVALID_INTEGRATION_CONFIG",
        "No readable worksheet found in the attached spreadsheet.",
      );
    }

    const values: Array<Array<string | number | boolean>> = [
      targetSheet.headers,
      ...targetSheet.rows,
    ];

    return appendGoogleSheetRows(ctx, {
      spreadsheetId: input.spreadsheetId,
      range: input.range,
      values,
    });
  },
});

export const sheetsAppendRowTool = createIntegrationTool({
  name: "sheets_append_row",
  description:
    "Append rows to a connected Google Sheets spreadsheet. For uploaded Excel/CSV files, pass `spreadsheetFileId` (and optional `sheetName`) instead of manually copying rows into `values`. Requires human approval.",
  provider: "google_sheets",
  tags: ["google_sheets", "spreadsheet", "write"],
  riskLevel: "high",
  requiredPermissions: ["integrations:sheets:write"],
  requiresApproval: true,
  inputSchema: z.object({
    integrationId: OptionalIntegrationId,
    spreadsheetId: z.string().min(1),
    range: z.string().min(1),
    spreadsheetFileId: z.string().min(1).optional(),
    sheetName: z.string().min(1).optional(),
    values: z.array(z.array(SheetInputCellValue)).min(1).optional(),
  }),
  outputSchema: z.object({
    spreadsheetId: z.string(),
    updatedRange: z.string(),
    updatedRows: z.number().int(),
  }),
  handler: async (ctx, input) => {
    let values: Array<Array<string | number | boolean>> | undefined =
      input.values;

    if (!values && input.spreadsheetFileId) {
      const cached = loadCachedSpreadsheet(ctx.userId, input.spreadsheetFileId);
      if (!cached) {
        throw new IntegrationError(
          "INVALID_INTEGRATION_CONFIG",
          `Uploaded spreadsheet "${input.spreadsheetFileId}" was not found or expired. Please re-attach the Excel file.`,
        );
      }
      const targetSheet = input.sheetName
        ? cached.sheets.find(
            (s) => s.name.toLowerCase() === input.sheetName!.toLowerCase(),
          ) ?? cached.sheets[0]
        : cached.sheets[0];

      if (!targetSheet) {
        throw new IntegrationError(
          "INVALID_INTEGRATION_CONFIG",
          "No readable worksheet found in the attached spreadsheet.",
        );
      }
      values = [targetSheet.headers, ...targetSheet.rows];
    }

    if (!values || values.length === 0) {
      throw new IntegrationError(
        "INVALID_INTEGRATION_CONFIG",
        "Either `values` or `spreadsheetFileId` must be provided.",
      );
    }

    return appendGoogleSheetRows(ctx, {
      spreadsheetId: input.spreadsheetId,
      range: input.range,
      values,
    });
  },
});

export const sheetsUpdateRangeTool = createIntegrationTool({
  name: "sheets_update_range",
  description:
    "Update an existing range in a connected Google Sheets spreadsheet. Requires human approval.",
  provider: "google_sheets",
  tags: ["google_sheets", "spreadsheet", "write"],
  riskLevel: "high",
  requiredPermissions: ["integrations:sheets:write"],
  requiresApproval: true,
  inputSchema: z.object({
    integrationId: OptionalIntegrationId,
    spreadsheetId: z.string().min(1),
    range: z.string().min(1),
    values: z.array(z.array(SheetInputCellValue)).min(1),
  }),
  outputSchema: z.object({
    spreadsheetId: z.string(),
    updatedRange: z.string(),
    updatedRows: z.number().int(),
  }),
  handler: (ctx, input) => updateGoogleSheetRange(ctx, input),
});

export const slackSendNotificationTool = createIntegrationTool({
  name: "slack_send_notification",
  description:
    "Post a notification message to a Slack channel. Requires human approval.",
  provider: "slack",
  tags: ["slack", "notification", "write"],
  riskLevel: "high",
  requiredPermissions: ["integrations:slack:write"],
  requiresApproval: true,
  inputSchema: z.object({
    integrationId: OptionalIntegrationId,
    channel: z.string().min(1, "Slack channel is required (e.g. '#general')."),
    message: z.string().min(1, "Message text is required."),
  }),
  outputSchema: z.object({
    ok: z.boolean(),
    channel: z.string(),
    ts: z.string(),
    mode: z.enum(["mock", "live"]),
  }),
  handler: (ctx, input) => sendSlackNotification(ctx, input),
});

export const customRestListEndpointsTool = createIntegrationTool({
  name: "custom_rest_list_endpoints",
  description:
    "List saved API endpoints, HTTP methods, required fields, and sample JSON bodies for the connected Custom REST API integration. Call this first when you need to discover the exact endpoint path or payload schema.",
  provider: "custom_rest",
  tags: ["rest", "http", "api", "discover"],
  riskLevel: "low",
  requiredPermissions: ["integrations:custom_rest:read"],
  requiresApproval: false,
  inputSchema: z.object({
    integrationId: OptionalIntegrationId,
  }),
  outputSchema: z.object({
    integrationId: z.string(),
    baseUrl: z.string(),
    endpoints: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        method: z.string(),
        path: z.string(),
        description: z.string().optional(),
        requiredFields: z.array(z.string()).optional(),
        sampleBody: z.record(z.string(), z.unknown()).optional(),
      }),
    ),
  }),
  handler: async (ctx) => ({
    integrationId: ctx.integrationId,
    baseUrl: typeof ctx.config.baseUrl === "string" ? ctx.config.baseUrl : "",
    endpoints: Array.isArray(ctx.config.endpoints)
      ? (ctx.config.endpoints as Array<{
          id: string;
          name: string;
          method: string;
          path: string;
          description?: string;
          requiredFields?: string[];
          sampleBody?: Record<string, unknown>;
        }>)
      : [],
  }),
});

export const customRestRequestTool = createIntegrationTool({
  name: "custom_rest_request",
  description:
    "Send an HTTP request to a connected Custom REST API integration. Call custom_rest_list_endpoints first if you do not know the exact path or body fields. Requires human approval.",
  provider: "custom_rest",
  tags: ["rest", "http", "api"],
  riskLevel: "high",
  requiredPermissions: ["integrations:custom_rest:execute"],
  requiresApproval: true,
  inputSchema: z.object({
    integrationId: OptionalIntegrationId,
    method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]),
    path: z.string().min(1, "Relative API path is required (e.g. '/v1/orders')."),
    query: z.record(z.string(), z.coerce.string()).optional(),
    headers: z.record(z.string(), z.string()).optional(),
    body: z.unknown().optional(),
  }),
  outputSchema: z.object({
    status: z.number().int(),
    ok: z.boolean(),
    data: z.unknown(),
  }),
  handler: (ctx, input) => executeCustomRestRequest(ctx, input),
});

export const discordSendMessageTool = createIntegrationTool({
  name: "discord_send_message",
  description:
    "Post a message to a Discord channel via connected Discord Webhook. Requires human approval.",
  provider: "discord",
  tags: ["discord", "notification", "write"],
  riskLevel: "high",
  requiredPermissions: ["integrations:discord:write"],
  requiresApproval: true,
  inputSchema: z.object({
    integrationId: OptionalIntegrationId,
    content: z.string().min(1, "Message content is required.").max(2000),
    username: z.string().max(80).optional(),
  }),
  outputSchema: z.object({
    ok: z.boolean(),
    mode: z.enum(["mock", "live"]),
    deliveredAt: z.string(),
  }),
  handler: (ctx, input) => sendDiscordMessage(ctx, input),
});

export const telegramSendMessageTool = createIntegrationTool({
  name: "telegram_send_message",
  description:
    "Send a message to a Telegram chat using the connected Telegram Bot. Requires human approval.",
  provider: "telegram",
  tags: ["telegram", "notification", "write"],
  riskLevel: "high",
  requiredPermissions: ["integrations:telegram:write"],
  requiresApproval: true,
  inputSchema: z.object({
    integrationId: OptionalIntegrationId,
    chatId: z.string().optional().describe("Target Telegram chat ID (optional if defaultChatId is set)."),
    text: z.string().min(1, "Message text is required.").max(4096),
  }),
  outputSchema: z.object({
    ok: z.boolean(),
    chatId: z.string(),
    messageId: z.number().int(),
    mode: z.enum(["mock", "live"]),
  }),
  handler: (ctx, input) => sendTelegramMessage(ctx, input),
});

export const githubListIssuesTool = createIntegrationTool({
  name: "github_list_issues",
  description:
    "List issues in a GitHub repository using the connected GitHub account.",
  provider: "github",
  tags: ["github", "issues", "read"],
  riskLevel: "low",
  requiredPermissions: ["integrations:github:read"],
  requiresApproval: false,
  inputSchema: z.object({
    integrationId: OptionalIntegrationId,
    owner: z.string().optional().describe("Repository owner (optional if defaultRepo is configured)."),
    repo: z.string().optional().describe("Repository name (optional if defaultRepo is configured)."),
    state: z.enum(["open", "closed", "all"]).optional().default("open"),
    limit: z.number().int().min(1).max(30).optional().default(10),
  }),
  outputSchema: z.object({
    issues: z.array(
      z.object({
        number: z.number().int(),
        title: z.string(),
        state: z.string(),
        url: z.string(),
        author: z.string(),
      }),
    ),
    total: z.number().int(),
  }),
  handler: (ctx, input) => listGithubIssues(ctx, input),
});

export const githubCreateIssueTool = createIntegrationTool({
  name: "github_create_issue",
  description:
    "Create a new GitHub issue in a repository. Requires human approval.",
  provider: "github",
  tags: ["github", "issues", "write"],
  riskLevel: "high",
  requiredPermissions: ["integrations:github:write"],
  requiresApproval: true,
  inputSchema: z.object({
    integrationId: OptionalIntegrationId,
    owner: z.string().optional(),
    repo: z.string().optional(),
    title: z.string().min(1, "Issue title is required.").max(255),
    body: z.string().optional(),
    labels: z.array(z.string()).optional(),
  }),
  outputSchema: z.object({
    number: z.number().int(),
    title: z.string(),
    state: z.string(),
    url: z.string(),
    author: z.string(),
    mode: z.enum(["mock", "live"]),
  }),
  handler: (ctx, input) => createGithubIssue(ctx, input),
});

export const INTEGRATION_TOOLS = [
  gmailReadEmailsTool,
  gmailSendEmailTool,
  sheetsReadRangeTool,
  sheetsImportSpreadsheetTool,
  sheetsAppendRowTool,
  sheetsUpdateRangeTool,
  slackSendNotificationTool,
  customRestListEndpointsTool,
  customRestRequestTool,
  discordSendMessageTool,
  telegramSendMessageTool,
  githubListIssuesTool,
  githubCreateIssueTool,
] as const;
