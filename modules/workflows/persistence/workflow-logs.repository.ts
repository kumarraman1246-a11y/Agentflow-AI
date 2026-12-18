import "server-only";

import { Prisma } from "@/lib/generated/prisma/client";
import { withUser } from "@/lib/security/with-user";

import type { WorkflowExecutionLogEntry } from "../execution/execution.types";

export async function appendWorkflowExecutionLog(
  entry: WorkflowExecutionLogEntry,
): Promise<void> {
  try {
    await withUser(entry.userId, async (tx) => {
      await tx.workflow_execution_logs.create({
        data: {
          execution_id: entry.executionId,
          user_id: entry.userId,
          node_id: entry.nodeId ?? null,
          node_type: entry.nodeType ?? null,
          event_type: entry.eventType,
          level: entry.level,
          message: entry.message,
          error_category: entry.errorCategory ?? null,
          metadata: entry.metadata
            ? (JSON.parse(JSON.stringify(entry.metadata)) as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          duration_ms: entry.durationMs ?? null,
        },
      });
    });
  } catch (error) {
    console.error("[workflow-logs] Failed to append execution log:", error);
  }
}

export async function listWorkflowExecutionLogs(
  executionId: string,
  userId: string,
) {
  return withUser(userId, async (tx) => {
    return tx.workflow_execution_logs.findMany({
      where: {
        execution_id: executionId,
        user_id: userId,
      },
      orderBy: { created_at: "asc" },
    });
  });
}
