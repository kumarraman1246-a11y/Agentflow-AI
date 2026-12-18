import "server-only";

import { getWorkflowExecutionQueue } from "./workflow-execution.queue";

function getSchedulerId(workflowId: string): string {
  return `wf-cron:${workflowId}`;
}

/**
 * Validates basic 5-field cron syntax (e.g. "0 9 * * *" or "*\/15 * * * *").
 */
export function isValidCronExpression(expr: string): boolean {
  const parts = expr.trim().split(/\s+/);
  return parts.length === 5 && parts.every((part) => /^[\d*/,-]+$/.test(part));
}

/**
 * Registers or updates a BullMQ repeatable job scheduler for a cron-triggered workflow.
 */
export async function syncWorkflowCronSchedule(input: {
  workflowId: string;
  workflowVersion: number;
  userId: string;
  cronExpression: string | null;
  enabled: boolean;
}): Promise<void> {
  const queue = getWorkflowExecutionQueue();
  const schedulerId = getSchedulerId(input.workflowId);

  if (!input.enabled || !input.cronExpression) {
    await queue.removeJobScheduler(schedulerId).catch(() => undefined);
    return;
  }

  await queue.upsertJobScheduler(
    schedulerId,
    { pattern: input.cronExpression.trim() },
    {
      name: "execute-workflow",
      data: {
        executionId: `cron-${input.workflowId}-${Date.now()}`,
        workflowId: input.workflowId,
        workflowVersion: input.workflowVersion,
        userId: input.userId,
        conversationId: `cron-${input.workflowId}`,
        triggerInput: { source: "cron", pattern: input.cronExpression.trim() },
        mode: "start",
      },
    },
  );
}
