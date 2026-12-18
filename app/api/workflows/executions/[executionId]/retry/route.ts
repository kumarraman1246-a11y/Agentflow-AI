import { NextResponse } from "next/server";

import { verifySession } from "@/lib/security/session";
import type { WorkflowExecutionContext } from "@/modules/workflows/execution/execution.context";
import type { WorkflowExecutionState } from "@/modules/workflows/execution/execution.types";
import {
  getWorkflowExecutionRecord,
  updateWorkflowExecutionRecord,
} from "@/modules/workflows/persistence/workflow.repository";
import { appendWorkflowExecutionLog } from "@/modules/workflows/persistence/workflow-logs.repository";
import { enqueueWorkflowRecoveryJob } from "@/modules/workflows/queue/workflow-execution.queue";

interface RouteContext {
  params: Promise<{ executionId: string }>;
}

const RETRYABLE_EXECUTION_STATUSES = new Set(["failed", "cancelled"]);

export async function POST(_request: Request, { params }: RouteContext) {
  try {
    const userId = await verifySession();

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { executionId } = await params;
    const record = await getWorkflowExecutionRecord(executionId, userId);

    if (!record) {
      return NextResponse.json(
        { success: false, error: "Workflow execution not found" },
        { status: 404 },
      );
    }

    if (!RETRYABLE_EXECUTION_STATUSES.has(record.status)) {
      return NextResponse.json(
        {
          success: false,
          error: `Cannot retry execution with status "${record.status}".`,
        },
        { status: 409 },
      );
    }

    const now = new Date().toISOString();
    const context = record.context as unknown as WorkflowExecutionContext;
    const prevState = record.state as unknown as WorkflowExecutionState;

    const resetState: WorkflowExecutionState = {
      ...prevState,
      status: "retrying",
      completedAt: null,
      updatedAt: now,
    };

    await updateWorkflowExecutionRecord({
      executionId,
      userId,
      context,
      state: resetState,
      allowCancelledReset: true,
    });

    await appendWorkflowExecutionLog({
      executionId,
      userId,
      nodeId: prevState.currentNodeId ?? undefined,
      eventType: "node_retrying",
      level: "warn",
      message: `Manual retry requested from status "${record.status}".`,
    });

    await enqueueWorkflowRecoveryJob({
      executionId,
      workflowId: record.workflow_id,
      workflowVersion: record.workflow_version,
      userId,
      conversationId: record.conversation_id,
    });

    return NextResponse.json(
      {
        success: true,
        executionId,
        status: "retrying",
      },
      { status: 202 },
    );
  } catch (error) {
    console.error("Failed to retry workflow execution:", error);

    return NextResponse.json(
      { success: false, error: "Failed to retry workflow execution" },
      { status: 500 },
    );
  }
}
