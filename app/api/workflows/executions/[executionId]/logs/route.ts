import { NextResponse } from "next/server";

import { verifySession } from "@/lib/security/session";
import { withUser } from "@/lib/security/with-user";
import { getWorkflowExecutionWithNodes } from "@/modules/workflows/persistence/workflow.repository";
import { listWorkflowExecutionLogs } from "@/modules/workflows/persistence/workflow-logs.repository";

interface RouteContext {
  params: Promise<{ executionId: string }>;
}

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const userId = await verifySession();

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { executionId } = await params;

    const [execution, logs, modelUsage] = await Promise.all([
      getWorkflowExecutionWithNodes(executionId, userId),
      listWorkflowExecutionLogs(executionId, userId),
      withUser(userId, (tx) =>
        tx.model_usage_logs.findMany({
          where: {
            execution_id: executionId,
            user_id: userId,
          },
          orderBy: { created_at: "asc" },
        }),
      ),
    ]);

    if (!execution) {
      return NextResponse.json(
        { success: false, error: "Workflow execution not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      execution: {
        id: execution.id,
        workflowId: execution.workflow_id,
        workflowVersion: execution.workflow_version,
        status: execution.status,
        startedAt: execution.started_at,
        completedAt: execution.completed_at,
        createdAt: execution.created_at,
        state: execution.state,
        nodeExecutions: execution.node_executions,
      },
      logs,
      modelUsage,
    });
  } catch (error) {
    console.error("Failed to fetch workflow execution logs:", error);

    return NextResponse.json(
      { success: false, error: "Failed to fetch workflow execution logs" },
      { status: 500 },
    );
  }
}
