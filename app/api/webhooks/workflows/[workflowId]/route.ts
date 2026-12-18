import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

import { prisma } from "@/lib/database/prisma";
import { withUser } from "@/lib/security/with-user";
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

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const { workflowId } = await params;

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

    if (workflowRow.webhook_secret) {
      const url = new URL(request.url);
      const providedSecret =
        request.headers.get("x-webhook-secret")?.trim() ||
        url.searchParams.get("secret")?.trim() ||
        "";

      if (!providedSecret || !secretsMatch(workflowRow.webhook_secret, providedSecret)) {
        return NextResponse.json(
          { success: false, error: "Invalid webhook secret." },
          { status: 401 },
        );
      }
    }

    const payload = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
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

    const { context, state } = initializeWorkflowExecution({
      workflow,
      userId: workflowRow.user_id,
      conversationId,
      variables: payload,
    });

    await createWorkflowExecutionRecord({
      workflow,
      context,
      state,
      triggerInput: payload,
      workspaceId: workflowRow.workspace_id,
    });

    const jobId = await enqueueWorkflowExecutionJob({
      executionId: state.executionId,
      workflowId: workflow.id,
      workflowVersion: workflow.version,
      userId: workflowRow.user_id,
      conversationId,
      triggerInput: payload,
      mode: "start",
    });

    return NextResponse.json(
      {
        success: true,
        executionId: state.executionId,
        jobId,
      },
      { status: 202 },
    );
  } catch (error) {
    console.error("Webhook workflow trigger failed:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to trigger workflow.",
      },
      { status: 500 },
    );
  }
}
