"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Clock,
  Cpu,
  RefreshCw,
  RotateCcw,
  StopCircle,
  Wrench,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  fetchMonitoringData,
  performExecutionAction,
  setMonitoringLimit,
  setMonitoringPage,
  type MonitoringRange,
} from "@/modules/workflows/store/monitoring.slice";

const STATUS_BADGE: Record<string, string> = {
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  failed: "bg-red-50 text-red-700 border-red-200",
  cancelled: "bg-gray-100 text-gray-700 border-gray-300",
  running: "bg-blue-50 text-blue-700 border-blue-200",
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  retrying: "bg-orange-50 text-orange-700 border-orange-200",
  awaiting_approval: "bg-purple-50 text-purple-700 border-purple-200",
  waiting_for_clarification: "bg-indigo-50 text-indigo-700 border-indigo-200",
};

function formatDurationMs(ms: number | null): string {
  if (ms === null || ms < 0) return "—";
  if (ms < 1000) return `${ms}ms`;
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  const mins = Math.floor(seconds / 60);
  const rem = Math.round(seconds % 60);
  return `${mins}m ${rem}s`;
}

function formatToolName(name: string): string {
  return name
    .split("_")
    .filter(Boolean)
    .map((word) => {
      const upper = word.toUpperCase();
      if (upper === "REST" || upper === "API" || upper === "AI") return upper;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

export function MonitoringDashboard() {
  const dispatch = useAppDispatch();
  const [range, setRange] = useState<MonitoringRange>("7d");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const {
    summary,
    executions,
    page,
    limit,
    total,
    totalPages,
    loadingDashboard: loading,
    refreshingDashboard: refreshing,
    actionExecutionId: actionId,
  } = useAppSelector((state) => state.monitoring);

  const fetchData = useCallback(async () => {
    const action = await dispatch(
      fetchMonitoringData({
        range,
        statusFilter: statusFilter || undefined,
        page,
        limit,
      }),
    );
    if (fetchMonitoringData.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to load monitoring data");
    }
  }, [dispatch, range, statusFilter, page, limit]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleCancel = async (executionId: string) => {
    const action = await dispatch(
      performExecutionAction({ executionId, action: "cancel" }),
    );
    if (performExecutionAction.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to cancel execution");
    } else {
      toast.success("Workflow execution cancelled");
      await fetchData();
    }
  };

  const handleRetry = async (executionId: string) => {
    const action = await dispatch(
      performExecutionAction({ executionId, action: "retry" }),
    );
    if (performExecutionAction.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to retry execution");
    } else {
      toast.success("Workflow retry queued");
      await fetchData();
    }
  };

  const kpis = summary?.kpis;
  const agent = summary?.agentActivity;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
            Execution Monitoring &amp; Reliability
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Track workflow runs, step-by-step logs, model usage, tool activity,
            and error recovery.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(["24h", "7d", "30d"] as MonitoringRange[]).map((r) => (
            <Button
              key={r}
              variant={range === r ? "default" : "outline"}
              size="sm"
              onClick={() => setRange(r)}
            >
              {r}
            </Button>
          ))}
          <Button
            variant="outline"
            size="sm"
            onClick={() => void fetchData()}
            disabled={loading || refreshing}
          >
            <RefreshCw
              className={`mr-1.5 h-4 w-4 ${loading || refreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-gray-500">
            <span>Total Executions</span>
            <Activity className="h-4 w-4 text-gray-400" />
          </div>
          <p className="mt-2 text-2xl font-bold">
            {kpis ? kpis.totalExecutions : "—"}
          </p>
          <div className="mt-1 text-xs text-gray-500">
            {kpis ? `${kpis.successRate}% success rate` : <Skeleton className="h-3.5 w-24" />}
          </div>
        </div>

        <div className="rounded-xl border bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-gray-500">
            <span>Successful</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">
            {kpis ? kpis.successfulExecutions : "—"}
          </p>
          <p className="mt-1 text-xs text-gray-500">Completed runs</p>
        </div>

        <div className="rounded-xl border bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-gray-500">
            <span>Failed</span>
            <XCircle className="h-4 w-4 text-red-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-red-700">
            {kpis ? kpis.failedExecutions : "—"}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {kpis ? `${kpis.cancelledExecutions} cancelled` : ""}
          </p>
        </div>

        <div className="rounded-xl border bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-gray-500">
            <span>Running Workflows</span>
            <button
              type="button"
              onClick={() => void fetchData()}
              disabled={loading || refreshing}
              aria-label="Refresh running workflows"
              title="Refresh"
              className="cursor-pointer rounded p-1 text-blue-600 transition hover:bg-blue-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading || refreshing ? "animate-spin" : ""}`}
              />
            </button>
          </div>
          <p className="mt-2 text-2xl font-bold text-blue-700">
            {kpis ? kpis.runningWorkflows : "—"}
          </p>
          <p className="mt-1 text-xs text-gray-500">Active & awaiting approval</p>
        </div>

        <div className="rounded-xl border bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-gray-500">
            <span>Avg Execution Time</span>
            <Clock className="h-4 w-4 text-gray-400" />
          </div>
          <p className="mt-2 text-2xl font-bold">
            {kpis ? formatDurationMs(kpis.averageExecutionTimeMs) : "—"}
          </p>
          <p className="mt-1 text-xs text-gray-500">End-to-end duration</p>
        </div>
      </div>

      {/* Middle Row: Agent Activity & Tool Usage */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border bg-white p-5">
          <div className="flex items-center gap-2">
            <Cpu className="h-5 w-5 text-indigo-600" />
            <h2 className="font-semibold">Agent Activity & Model Usage</h2>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <p className="text-xs text-gray-500">Agent Runs</p>
              <p className="mt-1 text-lg font-semibold">
                {agent ? agent.totalAgentRuns : "—"}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Model Calls</p>
              <p className="mt-1 text-lg font-semibold">
                {agent ? agent.totalModelCalls : "—"}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Total Tokens</p>
              <p className="mt-1 text-lg font-semibold">
                {agent ? agent.totalTokens.toLocaleString() : "—"}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Avg Latency</p>
              <p className="mt-1 text-lg font-semibold">
                {agent ? formatDurationMs(agent.averageModelLatencyMs) : "—"}
              </p>
            </div>
          </div>

          {agent && (
            <p className="mt-4 text-xs text-gray-500">
              Prompt: {agent.promptTokens.toLocaleString()} tokens · Completion:{" "}
              {agent.completionTokens.toLocaleString()} tokens · Completed
              agents: {agent.completedAgentRuns} / Failed:{" "}
              {agent.failedAgentRuns}
            </p>
          )}
        </div>

        <div className="rounded-xl border bg-white p-5">
          <div className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-amber-600" />
            <h2 className="font-semibold">Tool Usage</h2>
          </div>

          {!summary || summary.toolUsage.length === 0 ? (
            <p className="mt-4 text-sm text-gray-500">
              No tool executions recorded in this time range.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {summary.toolUsage.slice(0, 6).map((tool) => (
                <div
                  key={tool.toolName}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="text-xs font-medium text-gray-800">
                    {formatToolName(tool.toolName)}
                  </span>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-emerald-700">
                      {tool.completed} ok
                    </span>
                    <span className="text-red-600">{tool.failed} err</span>
                    <span className="font-semibold text-gray-900">
                      {tool.total} total
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Executions Table */}
      <div className="rounded-xl border bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Workflow Executions ({total})</h2>

          <select
            aria-label="Filter executions by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              dispatch(setMonitoringPage(1));
            }}
            className="rounded-lg border bg-white px-3 py-1.5 text-sm"
          >
            <option value="">All statuses</option>
            <option value="running">Running</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
            <option value="cancelled">Cancelled</option>
            <option value="awaiting_approval">Awaiting Approval</option>
            <option value="retrying">Retrying</option>
          </select>
        </div>

        {executions.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-500">
            No workflow executions found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs uppercase text-gray-500">
                <tr>
                  <th className="py-2 pr-4">Execution ID</th>
                  <th className="py-2 pr-4">Workflow</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Duration</th>
                  <th className="py-2 pr-4">Started</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {executions.map((exec) => {
                  const durationMs =
                    exec.started_at && exec.completed_at
                      ? new Date(exec.completed_at).getTime() -
                        new Date(exec.started_at).getTime()
                      : null;

                  const canCancel = [
                    "pending",
                    "running",
                    "retrying",
                    "awaiting_approval",
                    "waiting_for_clarification",
                  ].includes(exec.status);

                  const canRetry = ["failed", "cancelled"].includes(
                    exec.status,
                  );

                  return (
                    <tr key={exec.id} className="hover:bg-gray-50">
                      <td className="py-2.5 pr-4 font-mono text-xs">
                        <Link
                          href={`/executions/${exec.id}`}
                          className="text-blue-600 hover:underline"
                        >
                          {exec.id.slice(0, 8)}…
                        </Link>
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-xs text-gray-700">
                        {exec.workflow_id} (v{exec.workflow_version})
                      </td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            STATUS_BADGE[exec.status] ??
                            "bg-gray-100 text-gray-700 border-gray-200"
                          }`}
                        >
                          {formatToolName(exec.status)}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-gray-600">
                        {formatDurationMs(durationMs)}
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-gray-500">
                        {new Date(exec.created_at).toLocaleString()}
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            href={`/executions/${exec.id}`}
                            className="text-xs font-medium text-gray-700 hover:underline"
                          >
                            Logs
                          </Link>
                          {canCancel && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={actionId === exec.id}
                              onClick={() => void handleCancel(exec.id)}
                            >
                              <StopCircle className="mr-1 h-3.5 w-3.5" />
                              Cancel
                            </Button>
                          )}
                          {canRetry && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={actionId === exec.id}
                              onClick={() => void handleRetry(exec.id)}
                            >
                              <RotateCcw className="mr-1 h-3.5 w-3.5" />
                              Retry
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {total > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-xs text-zinc-600">
            <div className="flex items-center gap-2">
              <span>Rows per page:</span>
              <select
                aria-label="Rows per page"
                value={limit}
                onChange={(e) => {
                  dispatch(setMonitoringLimit(Number(e.target.value)));
                }}
                className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs font-medium text-zinc-800"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span className="text-zinc-500">
                Showing {(page - 1) * limit + 1}–
                {Math.min(page * limit, total)} of {total}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1 || loading}
                onClick={() => dispatch(setMonitoringPage(Math.max(1, page - 1)))}
              >
                Previous
              </Button>
              <span className="px-2 font-medium text-zinc-700">
                Page {page} of {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= totalPages || loading}
                onClick={() =>
                  dispatch(setMonitoringPage(Math.min(totalPages, page + 1)))
                }
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
