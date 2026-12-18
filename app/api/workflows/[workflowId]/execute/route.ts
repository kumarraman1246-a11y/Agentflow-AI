import { NextResponse } from "next/server";

import { verifySession } from "@/lib/security/session";
import { withUser } from "@/lib/security/with-user";
import { initializeWorkflowExecution } from "@/modules/workflows/engine/workflow-execution.service";
import {
  createWorkflowExecutionRecord,
  findWorkflowExecutionByIdempotencyKey,
  getWorkflowDefinition,
} from "@/modules/workflows/persistence/workflow.repository";
import { enqueueWorkflowExecutionJob } from "@/modules/workflows/queue/workflow-execution.queue";

interface RouteContext {
  params: Promise<{ workflowId: string }>;
}

interface ExecuteWorkflowRequestBody {
  conversationId?: unknown;
  triggerInput?: unknown;
  variables?: unknown; 
  threadId?: unknown;
  workspaceId?: unknown;
  idempotencyKey?: unknown;
}

export async function POST(
  request: Request,
  { params }: RouteContext,
) {
  try {
    const userId = await verifySession();

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { workflowId } = await params;
    const body = (await request.json().catch(() => ({}))) as ExecuteWorkflowRequestBody;

    if (
      typeof body.conversationId !== "string" ||
      body.conversationId.trim().length === 0
    ) {
      return NextResponse.json(
        { success: false, error: "conversationId is required" },
        { status: 400 },
      );
    }

    const workflow = await getWorkflowDefinition(workflowId, userId);

    if (!workflow) {
      return NextResponse.json(
        { success: false, error: "Workflow not found" },
        { status: 404 },
      );
    }

    const variables =
      body.variables &&
      typeof body.variables === "object" &&
      !Array.isArray(body.variables)
        ? (body.variables as Record<string, unknown>)
        : undefined;

    const threadId =
      typeof body.threadId === "string" && body.threadId.trim().length > 0
        ? body.threadId
        : undefined;

    let workspaceId =
      typeof body.workspaceId === "string" && body.workspaceId.trim().length > 0
        ? body.workspaceId
        : null;

    if (!workspaceId) {
      workspaceId = await withUser(userId, async (tx) => {
        const member = await tx.workspace_members.findFirst({
          where: { user_id: userId },
          orderBy: { joined_at: "asc" },
          select: { workspace_id: true },
        });
        return member?.workspace_id ?? null;
      }).catch(() => null);
    }

    const headerIdempotencyKey = request.headers.get("Idempotency-Key")?.trim();
    const bodyIdempotencyKey =
      typeof body.idempotencyKey === "string" &&
      body.idempotencyKey.trim().length > 0
        ? body.idempotencyKey.trim()
        : undefined;
    const idempotencyKey = headerIdempotencyKey || bodyIdempotencyKey;

    if (idempotencyKey) {
      const existing = await findWorkflowExecutionByIdempotencyKey(
        userId,
        idempotencyKey,
      );

      if (existing) {
        return NextResponse.json(
          {
            success: true,
            executionId: existing.id,
            status: existing.status,
            deduplicated: true,
          },
          { status: 200 },
        );
      }
    }

    const initialized = initializeWorkflowExecution({
      workflow,
      userId,
      conversationId: body.conversationId,
      ...(threadId ? { threadId } : {}),
      ...(variables ? { variables } : {}),
    });

    const contextWithWorkspace = {
      ...initialized.context,
      workspaceId,
    };

    await createWorkflowExecutionRecord({
      workflow: initialized.workflow,
      context: contextWithWorkspace,
      state: initialized.state,
      triggerInput: body.triggerInput,
      workspaceId,
      ...(idempotencyKey ? { idempotencyKey } : {}),
    });

    await enqueueWorkflowExecutionJob({
      executionId: initialized.state.executionId,
      workflowId: initialized.workflow.id,
      workflowVersion: initialized.workflow.version,
      userId,
      conversationId: body.conversationId,
      ...(body.triggerInput !== undefined
        ? { triggerInput: body.triggerInput }
        : {}),
    });

    return NextResponse.json(
      {
        success: true,
        executionId: initialized.state.executionId,
        status: initialized.state.status,
      },
      { status: 202 },
    );
  } catch (error) {
    console.error("Failed to enqueue workflow execution:", error);

    const message =
      error instanceof Error
        ? error.message
        : "Failed to enqueue workflow execution";

    const status = message.includes("Only published workflows") ? 409 : 500;

    return NextResponse.json(
      { success: false, error: message },
      { status },
    );
  }
}
