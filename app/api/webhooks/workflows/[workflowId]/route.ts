import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

import { prisma } from "@/lib/database/prisma";
import { withUser } from "@/lib/security/with-user";
import { extractRequestIp } from "@/modules/audit/audit.service";
import { WorkflowDefinitionSchema } from "@/modules/workflows/definitions/workflow.schema";
import { initializeWorkflowExecution } from "@/modules/workflows/engine/workflow-execution.service";
import { createWorkflowExecutionRecord } from "@/modules/workflows/persistence/workflow.repository";
import { enqueueWorkflowExecutionJob } from "@/modules/workflows/queue/workflow-execution.queue";

interface RouteContext {
  params: Promise<{ workflowId: string }>;
}

function secretsMatch(expected: string, provided: string): boolean {
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function sanitizeHeaders(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (
      lower === "authorization" ||
      lower === "x-webhook-secret" ||
      lower === "x-api-key" ||
      lower === "cookie"
    ) {
      out[key] = "[REDACTED]";
    } else {
      out[key] = value;
    }
  });
  return out;
}

async function verifyWorkspaceApiKey(
  rawKey: string,
  workspaceId: string | null,
  workflowOwnerId: string,
): Promise<boolean> {
  if (!rawKey.startsWith("af_live_")) return false;
  const keyHash = createHash("sha256").update(rawKey).digest("hex");
  const keyRow = await prisma.api_keys.findUnique({
    where: { key_hash: keyHash },
    select: {
      id: true,
      workspace_id: true,
      user_id: true,
      scopes: true,
      revoked_at: true,
      expires_at: true,
    },
  });
  if (!keyRow) return false;
  if (keyRow.revoked_at) return false;
  if (keyRow.expires_at && keyRow.expires_at.getTime() < Date.now()) {
    return false;
  }
  if (!keyRow.scopes.includes("workflows:execute")) return false;

  if (workspaceId) {
    if (keyRow.workspace_id !== workspaceId) return false;
  } else if (keyRow.user_id !== workflowOwnerId) {
    const member = await prisma.workspace_members.findFirst({
      where: { workspace_id: keyRow.workspace_id, user_id: workflowOwnerId },
      select: { id: true },
    });
    if (!member) return false;
  }

  await prisma.api_keys
    .update({
      where: { id: keyRow.id },
      data: { last_used_at: new Date() },
    })
    .catch(() => {});

  return true;
}

export async function POST(request: Request, { params }: RouteContext) {
  const startedAt = Date.now();
  const { workflowId } = await params;
  const ipAddress = extractRequestIp(request);
  const safeHeaders = sanitizeHeaders(request.headers);

  let workflowOwnerId: string | null = null;
  let workflowWorkspaceId: string | null = null;
  let parsedPayload: Record<string, unknown> = {};

  async function logWebhookAttempt(
    statusCode: number,
    responseBody: Record<string, unknown>,
    executionId?: string | null,
  ) {
    if (!workflowOwnerId) return;
    await prisma.webhook_logs
      .create({
        data: {
          workflow_id: workflowId,
          workspace_id: workflowWorkspaceId,
          user_id: workflowOwnerId,
          status_code: statusCode,
          request_headers: safeHeaders as object,
          request_body: parsedPayload as object,
          response_body: responseBody as object,
          execution_id: executionId ?? null,
          duration_ms: Date.now() - startedAt,
          ip_address: ipAddress,
        },
      })
      .catch(() => {});
  }

  try {
    const workflowRow = await prisma.workflows.findUnique({
      where: { id: workflowId },
      select: {
        id: true,
        user_id: true,
        workspace_id: true,
        name: true,
        version: true,
        status: true,
        trigger_type: true,
        webhook_secret: true,
        definition: true,
      },
    });

    if (!workflowRow || workflowRow.trigger_type !== "webhook") {
      return NextResponse.json(
        { success: false, error: "Webhook trigger not found or not enabled." },
        { status: 404 },
      );
    }

    workflowOwnerId = workflowRow.user_id;
    workflowWorkspaceId = workflowRow.workspace_id;
    parsedPayload = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;

    const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
    const apiKeyHeader = request.headers.get("x-api-key")?.trim() || bearer || "";
    const apiKeyValid = apiKeyHeader
      ? await verifyWorkspaceApiKey(
          apiKeyHeader,
          workflowRow.workspace_id,
          workflowRow.user_id,
        )
      : false;

    if (!apiKeyValid && workflowRow.webhook_secret) {
      const url = new URL(request.url);
      const providedSecret =
        request.headers.get("x-webhook-secret")?.trim() ||
        url.searchParams.get("secret")?.trim() ||
        "";

      if (
        !providedSecret ||
        !secretsMatch(workflowRow.webhook_secret, providedSecret)
      ) {
        const resBody = { success: false, error: "Invalid webhook secret or API key." };
        await logWebhookAttempt(401, resBody);
        return NextResponse.json(resBody, { status: 401 });
      }
    }

    const workflow = WorkflowDefinitionSchema.parse(workflowRow.definition);

    const conversationId = await withUser(workflowRow.user_id, async (tx) => {
      const conv = await tx.conversations.create({
        data: {
          user_id: workflowRow.user_id,
          title: `Webhook: ${workflowRow.name}`.slice(0, 250),
          model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
        },
        select: { id: true },
      });
      return conv.id;
    });

    const normalizedTriggerInput = {
      source:
        typeof parsedPayload.source === "string" && parsedPayload.source.trim()
          ? parsedPayload.source.trim()
          : "webhook",
      triggeredAt:
        typeof parsedPayload.triggeredAt === "string" &&
        parsedPayload.triggeredAt.trim()
          ? parsedPayload.triggeredAt.trim()
          : new Date().toISOString(),
      payload:
        parsedPayload.payload &&
        typeof parsedPayload.payload === "object" &&
        !Array.isArray(parsedPayload.payload)
          ? (parsedPayload.payload as Record<string, unknown>)
          : parsedPayload,
    };

    const { context, state } = initializeWorkflowExecution({
      workflow,
      userId: workflowRow.user_id,
      conversationId,
      variables: normalizedTriggerInput,
    });

    await createWorkflowExecutionRecord({
      workflow,
      context,
      state,
      triggerInput: normalizedTriggerInput,
      workspaceId: workflowRow.workspace_id,
    });

    const jobId = await enqueueWorkflowExecutionJob({
      executionId: state.executionId,
      workflowId: workflow.id,
      workflowVersion: workflow.version,
      userId: workflowRow.user_id,
      conversationId,
      triggerInput: normalizedTriggerInput,
      mode: "start",
    });

    const resBody = {
      success: true,
      executionId: state.executionId,
      jobId,
    };
    await logWebhookAttempt(202, resBody, state.executionId);
    return NextResponse.json(resBody, { status: 202 });
  } catch (error) {
    console.error("Webhook workflow trigger failed:", error);
    const resBody = {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to trigger webhook",
    };
    await logWebhookAttempt(500, resBody);
    return NextResponse.json(resBody, { status: 500 });
  }
}
