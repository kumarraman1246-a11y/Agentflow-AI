"use client";

import Link from "next/link";
import { useCallback, useEffect } from "react";
import {
  ArrowLeft,
  Clock,
  Cpu,
  RefreshCw,
  RotateCcw,
  StopCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  fetchExecutionLogs,
  performExecutionAction,
} from "@/modules/workflows/store/monitoring.slice";

const LEVEL_STYLES: Record<string, string> = {
  info: "border-blue-200 bg-blue-50 text-blue-700",
  warn: "border-amber-200 bg-amber-50 text-amber-700",
  error: "border-red-200 bg-red-50 text-red-700",
};

export function ExecutionDetailViewer({
  executionId,
}: {
  executionId: string;
}) {
  const dispatch = useAppDispatch();
  const {
    detail: rawData,
    loadingDetail: loading,
    actingDetail: acting,
  } = useAppSelector((state) => state.monitoring);
  const data = rawData?.execution.id === executionId ? rawData : null;

  const loadDetail = useCallback(async () => {
    const action = await dispatch(fetchExecutionLogs(executionId));
    if (fetchExecutionLogs.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to load execution logs");
    }
  }, [dispatch, executionId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleAction = async (actionType: "cancel" | "retry") => {
    const action = await dispatch(
      performExecutionAction({ executionId, action: actionType }),
    );
    if (performExecutionAction.rejected.match(action)) {
      toast.error(action.payload ?? `Failed to ${actionType} execution`);
    } else {
      toast.success(
        actionType === "cancel" ? "Execution cancelled" : "Retry queued",
      );
      await loadDetail();
    }
  };

  if (!data && (loading || rawData !== null)) {
    return (
      <div className="rounded-xl border bg-white p-8">
        <Loader centered size="lg" label="Loading execution logs" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <Link
          href="/executions"
          className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Monitoring
        </Link>
        <div className="rounded-xl border bg-white p-8 text-center text-sm text-gray-500">
          Execution not found.
        </div>
      </div>
    );
  }

  const { execution, logs, modelUsage } = data;
  const totalDurationMs =
    execution.startedAt && execution.completedAt
      ? new Date(execution.completedAt).getTime() -
        new Date(execution.startedAt).getTime()
      : null;

  const canCancel = [
    "pending",
    "running",
    "retrying",
    "awaiting_approval",
    "waiting_for_clarification",
  ].includes(execution.status);
  const canRetry = ["failed", "cancelled"].includes(execution.status);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/executions"
            className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Monitoring
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">
            Execution{" "}
            <span className="font-mono text-lg text-gray-600">
              {execution.id.slice(0, 8)}…
            </span>
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Workflow <span className="font-mono">{execution.workflowId}</span>{" "}
            (v{execution.workflowVersion}) · Status:{" "}
            <span className="font-semibold text-gray-800">
              {execution.status}
            </span>
            {totalDurationMs !== null ? ` · Duration: ${totalDurationMs}ms` : ""}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadDetail()}
            disabled={loading}
          >
            <RefreshCw
              className={`mr-1.5 h-4 w-4 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
          {canCancel && (
            <Button
              variant="outline"
              size="sm"
              disabled={acting}
              onClick={() => void handleAction("cancel")}
            >
              <StopCircle className="mr-1.5 h-4 w-4" />
              Cancel
            </Button>
          )}
          {canRetry && (
            <Button
              variant="outline"
              size="sm"
              disabled={acting}
              onClick={() => void handleAction("retry")}
            >
              <RotateCcw className="mr-1.5 h-4 w-4" />
              Retry
            </Button>
          )}
        </div>
      </div>

      {/* Node Execution Summary */}
      <div className="rounded-xl border bg-white p-5">
        <h2 className="font-semibold">Node Executions</h2>
        {execution.nodeExecutions.length === 0 ? (
          <p className="mt-3 text-sm text-gray-500">No node records yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs uppercase text-gray-500">
                <tr>
                  <th className="py-2 pr-4">Node</th>
                  <th className="py-2 pr-4">Type</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Attempts</th>
                  <th className="py-2 pr-4">Duration</th>
                  <th className="py-2">Error / Category</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {execution.nodeExecutions.map((node) => (
                  <tr key={node.id}>
                    <td className="py-2 pr-4 font-mono text-xs">
                      {node.node_id}
                    </td>
                    <td className="py-2 pr-4 text-xs text-gray-600">
                      {node.node_type}
                    </td>
                    <td className="py-2 pr-4 text-xs font-medium">
                      {node.status}
                    </td>
                    <td className="py-2 pr-4 text-xs">
                      {node.attempts} / {node.max_attempts}
                    </td>
                    <td className="py-2 pr-4 text-xs text-gray-600">
                      {node.duration_ms !== null ? `${node.duration_ms}ms` : "—"}
                    </td>
                    <td className="py-2 text-xs text-red-600">
                      {node.error
                        ? `${node.error.category ?? node.error.code ?? "error"}: ${node.error.message ?? ""}`
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Step-by-Step Execution Logs */}
      <div className="rounded-xl border bg-white p-5">
        <div className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-gray-500" />
          <h2 className="font-semibold">Step-by-Step Execution Timeline</h2>
        </div>

        {logs.length === 0 ? (
          <p className="mt-3 text-sm text-gray-500">
            No step-by-step logs recorded for this execution yet.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {logs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-lg border p-3 text-sm"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded border px-2 py-0.5 font-mono text-xs uppercase ${
                        LEVEL_STYLES[log.level] ?? LEVEL_STYLES.info
                      }`}
                    >
                      {log.level}
                    </span>
                    <span className="font-mono text-xs font-medium text-gray-700">
                      {log.event_type}
                    </span>
                    {log.node_id && (
                      <span className="font-mono text-xs text-gray-500">
                        node:{log.node_id}
                      </span>
                    )}
                    {log.error_category && (
                      <span className="rounded bg-red-50 px-2 py-0.5 font-mono text-xs text-red-700">
                        {log.error_category}
                      </span>
                    )}
                    {log.duration_ms !== null && (
                      <span className="text-xs text-gray-500">
                        ({log.duration_ms}ms)
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-gray-800">{log.message}</p>
                </div>
                <span className="text-xs text-gray-500">
                  {new Date(log.created_at).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Model Usage */}
      <div className="rounded-xl border bg-white p-5">
        <div className="flex items-center gap-2">
          <Cpu className="h-5 w-5 text-indigo-600" />
          <h2 className="font-semibold">Model Usage & Latency</h2>
        </div>
        {modelUsage.length === 0 ? (
          <p className="mt-3 text-sm text-gray-500">
            No model invocations recorded for this execution.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs uppercase text-gray-500">
                <tr>
                  <th className="py-2 pr-4">Node</th>
                  <th className="py-2 pr-4">Model</th>
                  <th className="py-2 pr-4">Prompt</th>
                  <th className="py-2 pr-4">Completion</th>
                  <th className="py-2 pr-4">Total Tokens</th>
                  <th className="py-2 pr-4">Duration</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {modelUsage.map((usage) => (
                  <tr key={usage.id}>
                    <td className="py-2 pr-4 font-mono text-xs">
                      {usage.node_id ?? "—"}
                    </td>
                    <td className="py-2 pr-4 font-mono text-xs">
                      {usage.provider}/{usage.model}
                    </td>
                    <td className="py-2 pr-4 text-xs">
                      {usage.prompt_tokens.toLocaleString()}
                    </td>
                    <td className="py-2 pr-4 text-xs">
                      {usage.completion_tokens.toLocaleString()}
                    </td>
                    <td className="py-2 pr-4 text-xs font-semibold">
                      {usage.total_tokens.toLocaleString()}
                    </td>
                    <td className="py-2 pr-4 text-xs">{usage.duration_ms}ms</td>
                    <td className="py-2 text-xs">{usage.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
