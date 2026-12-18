import "server-only";

import { withUser } from "@/lib/security/with-user";

export type MonitoringRange = "24h" | "7d" | "30d";

export interface MonitoringSummary {
  range: MonitoringRange;
  kpis: {
    totalExecutions: number;
    successfulExecutions: number;
    failedExecutions: number;
    cancelledExecutions: number;
    runningWorkflows: number;
    averageExecutionTimeMs: number;
    successRate: number;
  };
  agentActivity: {
    totalAgentRuns: number;
    completedAgentRuns: number;
    failedAgentRuns: number;
    totalModelCalls: number;
    totalTokens: number;
    promptTokens: number;
    completionTokens: number;
    averageModelLatencyMs: number;
  };
  toolUsage: Array<{
    toolName: string;
    total: number;
    completed: number;
    failed: number;
  }>;
  recentErrors: Array<{
    id: string;
    source: "workflow" | "node" | "tool";
    executionId?: string;
    nodeId?: string;
    toolName?: string;
    category: string;
    message: string;
    occurredAt: string;
  }>;
}

const RUNNING_STATUSES = [
  "pending",
  "running",
  "retrying",
  "awaiting_approval",
  "waiting_for_clarification",
];

function getSinceDate(range: MonitoringRange): Date {
  const now = Date.now();
  const hours = range === "24h" ? 24 : range === "7d" ? 24 * 7 : 24 * 30;
  return new Date(now - hours * 60 * 60 * 1000);
}

/**
 * Computes monitoring KPIs, agent activity, model usage, tool usage,
 * and recent error summaries for the authenticated user.
 */
export async function getMonitoringSummary(
  userId: string,
  range: MonitoringRange = "7d",
): Promise<MonitoringSummary> {
  const since = getSinceDate(range);

  return withUser(userId, async (tx) => {
    const [executions, agentNodes, modelLogs, toolExecutions, errorLogs] =
      await Promise.all([
        tx.workflow_executions.findMany({
          where: {
            user_id: userId,
            created_at: { gte: since },
          },
          select: {
            id: true,
            status: true,
            started_at: true,
            completed_at: true,
            created_at: true,
          },
        }),
        tx.workflow_node_executions.findMany({
          where: {
            user_id: userId,
            node_type: "ai_agent",
            created_at: { gte: since },
          },
          select: {
            status: true,
          },
        }),
        tx.model_usage_logs.findMany({
          where: {
            user_id: userId,
            created_at: { gte: since },
          },
          select: {
            prompt_tokens: true,
            completion_tokens: true,
            total_tokens: true,
            duration_ms: true,
          },
        }),
        tx.agent_tool_executions.findMany({
          where: {
            user_id: userId,
            created_at: { gte: since },
          },
          select: {
            id: true,
            tool_name: true,
            status: true,
            error: true,
            created_at: true,
          },
        }),
        tx.workflow_execution_logs.findMany({
          where: {
            user_id: userId,
            level: "error",
            created_at: { gte: since },
          },
          orderBy: { created_at: "desc" },
          take: 15,
          select: {
            id: true,
            execution_id: true,
            node_id: true,
            error_category: true,
            message: true,
            created_at: true,
          },
        }),
      ]);

    const totalExecutions = executions.length;
    const successfulExecutions = executions.filter(
      (e) => e.status === "completed",
    ).length;
    const failedExecutions = executions.filter(
      (e) => e.status === "failed",
    ).length;
    const cancelledExecutions = executions.filter(
      (e) => e.status === "cancelled",
    ).length;
    const runningWorkflows = executions.filter((e) =>
      RUNNING_STATUSES.includes(e.status),
    ).length;

    const durationsMs = executions
      .filter((e) => e.started_at && e.completed_at)
      .map(
        (e) =>
          (e.completed_at as Date).getTime() - (e.started_at as Date).getTime(),
      )
      .filter((d) => d >= 0);

    const averageExecutionTimeMs =
      durationsMs.length > 0
        ? Math.round(
            durationsMs.reduce((sum, d) => sum + d, 0) / durationsMs.length,
          )
        : 0;

    const finishedCount = successfulExecutions + failedExecutions;
    const successRate =
      finishedCount > 0
        ? Math.round((successfulExecutions / finishedCount) * 1000) / 10
        : 0;

    const totalTokens = modelLogs.reduce((sum, l) => sum + l.total_tokens, 0);
    const promptTokens = modelLogs.reduce((sum, l) => sum + l.prompt_tokens, 0);
    const completionTokens = modelLogs.reduce(
      (sum, l) => sum + l.completion_tokens,
      0,
    );
    const averageModelLatencyMs =
      modelLogs.length > 0
        ? Math.round(
            modelLogs.reduce((sum, l) => sum + l.duration_ms, 0) /
              modelLogs.length,
          )
        : 0;

    const toolMap = new Map<
      string,
      { toolName: string; total: number; completed: number; failed: number }
    >();

    for (const item of toolExecutions) {
      const entry = toolMap.get(item.tool_name) ?? {
        toolName: item.tool_name,
        total: 0,
        completed: 0,
        failed: 0,
      };
      entry.total += 1;
      if (item.status === "completed") entry.completed += 1;
      if (item.status === "failed") entry.failed += 1;
      toolMap.set(item.tool_name, entry);
    }

    const toolUsage = Array.from(toolMap.values()).sort(
      (a, b) => b.total - a.total,
    );

    const recentErrors: MonitoringSummary["recentErrors"] = [
      ...errorLogs.map((log) => ({
        id: log.id,
        source: (log.node_id ? "node" : "workflow") as "node" | "workflow",
        executionId: log.execution_id,
        nodeId: log.node_id ?? undefined,
        category: log.error_category ?? "unknown",
        message: log.message,
        occurredAt: log.created_at.toISOString(),
      })),
      ...toolExecutions
        .filter((t) => t.status === "failed" && t.error)
        .slice(0, 10)
        .map((t) => ({
          id: t.id,
          source: "tool" as const,
          toolName: t.tool_name,
          category: "integration_error",
          message: t.error ?? "Tool execution failed",
          occurredAt: t.created_at.toISOString(),
        })),
    ]
      .sort(
        (a, b) =>
          new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
      )
      .slice(0, 15);

    return {
      range,
      kpis: {
        totalExecutions,
        successfulExecutions,
        failedExecutions,
        cancelledExecutions,
        runningWorkflows,
        averageExecutionTimeMs,
        successRate,
      },
      agentActivity: {
        totalAgentRuns: agentNodes.length,
        completedAgentRuns: agentNodes.filter((n) => n.status === "completed")
          .length,
        failedAgentRuns: agentNodes.filter((n) => n.status === "failed").length,
        totalModelCalls: modelLogs.length,
        totalTokens,
        promptTokens,
        completionTokens,
        averageModelLatencyMs,
      },
      toolUsage,
      recentErrors,
    };
  });
}
