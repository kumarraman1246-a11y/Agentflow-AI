"use client";

import { useCallback, useEffect } from "react";
import {
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { Loader } from "@/components/ui/loader";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  fetchApprovals,
  resolveApproval,
  type PendingApprovalItem,
} from "@/modules/integrations/store/approvals.slice";

export function ApprovalsInbox() {
  const dispatch = useAppDispatch();
  const { items: approvals, loading, refreshing, busyId, banner } =
    useAppSelector((state) => state.approvals);

  const loadApprovals = useCallback(async () => {
    await dispatch(fetchApprovals());
  }, [dispatch]);

  useEffect(() => {
    void dispatch(fetchApprovals());
  }, [dispatch]);

  async function handleDecision(
    item: PendingApprovalItem,
    decision: "approve" | "reject",
  ) {
    const action = await dispatch(resolveApproval({ item, decision }));
    if (resolveApproval.fulfilled.match(action)) {
      await loadApprovals();
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
            Human Approvals
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Review and approve or reject sensitive external actions requested by
            AI agents and paused workflows.
          </p>
        </div>
        <button
          type="button"
          disabled={loading || refreshing}
          onClick={() => void loadApprovals()}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading || refreshing ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {banner && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            banner.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {banner.text}
        </div>
      )}

      {loading ? (
        <Loader centered label="Loading pending approvals" />
      ) : approvals.length === 0 ? (
        <div className="rounded-xl border bg-white p-8 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
          <h2 className="mt-3 font-semibold text-gray-900">
            No pending approvals
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            When an agent or workflow requests a sensitive action (such as
            sending an email or posting to Slack), it will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {approvals.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border bg-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      {item.preview?.riskLevel ?? "high"} risk
                    </span>
                    <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700">
                      {item.source === "workflow"
                        ? `Workflow: ${item.workflowName ?? item.workflowId}`
                        : "AI Agent Chat"}
                    </span>
                  </div>
                  <h2 className="mt-2 font-mono text-sm font-semibold text-gray-900">
                    {item.toolName}
                  </h2>
                  {item.preview?.description && (
                    <p className="mt-1 text-sm text-gray-600">
                      {item.preview.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleDecision(item, "approve")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {item.source === "workflow"
                      ? "Approve & Resume"
                      : "Approve"}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleDecision(item, "reject")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              </div>

              {item.preview?.arguments && (
                <pre className="mt-3 overflow-x-auto rounded-lg bg-gray-50 p-3 text-xs text-gray-800">
                  {JSON.stringify(item.preview.arguments, null, 2)}
                </pre>
              )}

              <div className="mt-3 flex items-center gap-4 text-xs text-gray-500">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  Expires: {new Date(item.expiresAt).toLocaleString()}
                </span>
                {item.nodeId && <span>Node: {item.nodeId}</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
