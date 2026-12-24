"use client";

import {
  Activity,
  Bell,
  CheckCheck,
  CheckCircle2,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { fetchApprovals } from "@/modules/integrations/store/approvals.slice";
import { fetchMonitoringData } from "@/modules/workflows/store/monitoring.slice";

const SEEN_STORAGE_KEY = "agentflow_seen_notifications_v1";

function loadSeenIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(SEEN_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function persistSeenIds(ids: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    // Keep only the most recent 200 keys so localStorage stays bounded.
    const trimmed = Array.from(ids).slice(-200);
    window.localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors.
  }
}

export function NotificationBell() {
  const dispatch = useAppDispatch();
  const [open, setOpen] = useState(false);
  const [seenIds, setSeenIds] = useState<Set<string>>(() => loadSeenIds());
  const containerRef = useRef<HTMLDivElement | null>(null);

  const approvals = useAppSelector((state) => state.approvals.items);
  const hasLoadedApprovals = useAppSelector(
    (state) => state.approvals.hasLoaded,
  );
  const executions = useAppSelector((state) => state.monitoring.executions);

  useEffect(() => {
    if (!hasLoadedApprovals) {
      void dispatch(fetchApprovals());
    }
    if (executions.length === 0) {
      void dispatch(fetchMonitoringData({ range: "24h", page: 1, limit: 5 }));
    }
  }, [dispatch, hasLoadedApprovals, executions.length]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    function onMouseDown(e: MouseEvent) {
      if (
        containerRef.current &&
        e.target instanceof Node &&
        !containerRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onMouseDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onMouseDown);
    };
  }, [open]);

  const recentRuns = executions.slice(0, 4);

  const unreadApprovalsCount = useMemo(
    () => approvals.filter((a) => !seenIds.has(`approval:${a.id}`)).length,
    [approvals, seenIds],
  );

  const unreadFailedRunsCount = useMemo(
    () =>
      recentRuns.filter(
        (e) => e.status === "failed" && !seenIds.has(`run:${e.id}`),
      ).length,
    [recentRuns, seenIds],
  );

  const badgeCount = unreadApprovalsCount + unreadFailedRunsCount;

  function markAsRead(keys: string[]) {
    setSeenIds((prev) => {
      const next = new Set(prev);
      for (const key of keys) {
        next.add(key);
      }
      persistSeenIds(next);
      return next;
    });
  }

  function handleMarkAllRead() {
    const keys = [
      ...approvals.map((a) => `approval:${a.id}`),
      ...recentRuns.map((r) => `run:${r.id}`),
    ];
    markAsRead(keys);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Notifications"
        aria-expanded={open}
        className="relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-50 hover:text-zinc-900"
      >
        <Bell className="h-4 w-4" />
        {badgeCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">
            {badgeCount > 9 ? "9+" : badgeCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-2.5">
            <span className="text-xs font-semibold text-zinc-900">
              Notifications
            </span>
            <div className="flex items-center gap-3">
              {badgeCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-zinc-600 hover:text-zinc-900"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </button>
              )}
              <Link
                href="/approvals"
                onClick={() => setOpen(false)}
                className="text-[11px] font-medium text-blue-600 hover:underline"
              >
                View Approvals
              </Link>
            </div>
          </div>

          <div className="max-h-80 divide-y divide-zinc-100 overflow-y-auto">
            {approvals.length === 0 && recentRuns.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-zinc-500">
                You&apos;re all caught up.
              </p>
            ) : (
              <>
                {approvals.slice(0, 3).map((item) => {
                  const key = `approval:${item.id}`;
                  const isUnread = !seenIds.has(key);
                  return (
                    <Link
                      key={item.id}
                      href="/approvals"
                      onClick={() => {
                        markAsRead([key]);
                        setOpen(false);
                      }}
                      className="flex items-start gap-2.5 px-4 py-2.5 text-xs transition-colors hover:bg-zinc-50"
                    >
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-zinc-900">
                          Approval Required
                        </p>
                        <p className="truncate text-[11px] text-zinc-500">
                          {item.workflowName || "AI Agent action"}
                        </p>
                      </div>
                      {isUnread && (
                        <span
                          className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-600"
                          aria-label="Unread"
                        />
                      )}
                    </Link>
                  );
                })}

                {recentRuns.map((run) => {
                  const key = `run:${run.id}`;
                  const isUnread = run.status === "failed" && !seenIds.has(key);
                  return (
                    <Link
                      key={run.id}
                      href={`/executions/${run.id}`}
                      onClick={() => {
                        markAsRead([key]);
                        setOpen(false);
                      }}
                      className="flex items-start gap-2.5 px-4 py-2.5 text-xs transition-colors hover:bg-zinc-50"
                    >
                      {run.status === "failed" ? (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                      ) : run.status === "completed" ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      ) : (
                        <Activity className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-zinc-900">
                          Workflow {run.status.replace(/_/g, " ")}
                        </p>
                        <p className="truncate text-[11px] text-zinc-500">
                          {run.workflow_id} ·{" "}
                          {new Date(run.created_at).toLocaleTimeString()}
                        </p>
                      </div>
                      {isUnread && (
                        <span
                          className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-red-600"
                          aria-label="Unread"
                        />
                      )}
                    </Link>
                  );
                })}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
