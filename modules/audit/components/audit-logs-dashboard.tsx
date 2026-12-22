"use client";

import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  ShieldAlert,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Loader } from "@/components/ui/loader";
import { Select } from "@/components/ui/select";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { fetchAuditLogs } from "@/modules/audit/store/audit.slice";

function getActionBadgeVariant(action: string) {
  if (action.includes("revoke") || action.includes("reject")) return "danger";
  if (action.includes("create") || action.includes("approve") || action.includes("publish")) {
    return "success";
  }
  return "neutral";
}

export function AuditLogsDashboard() {
  const dispatch = useAppDispatch();
  const { items, loading, page, totalPages, total } = useAppSelector(
    (state) => state.audit,
  );
  const [actionFilter, setActionFilter] = useState("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    void dispatch(fetchAuditLogs({ page: 1, action: "all", search: "" }));
  }, [dispatch]);

  function loadPage(nextPage: number, nextAction = actionFilter, nextSearch = search) {
    void dispatch(
      fetchAuditLogs({ page: nextPage, action: nextAction, search: nextSearch }),
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
          Security &amp; Audit Logs
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Filterable record of logins, API key changes, approvals, plan updates,
          and workflow publishes.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldAlert className="h-4 w-4 text-zinc-500" />
              Audit Trail ({total})
            </CardTitle>
            <CardDescription>
              Chronological record of security-sensitive workspace events.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  loadPage(1, actionFilter, e.target.value);
                }}
                placeholder="Search actor or action..."
                className="w-52 pl-8"
              />
            </div>
            <Select
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                loadPage(1, e.target.value, search);
              }}
              className="w-40"
              aria-label="Filter by category"
            >
              <option value="all">All categories</option>
              <option value="auth.">Authentication</option>
              <option value="api_key.">API Keys</option>
              <option value="approval.">Approvals</option>
              <option value="workflow.">Workflows</option>
              <option value="workspace.">Workspace &amp; Plan</option>
              <option value="profile.">Profile</option>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => loadPage(page)}
              disabled={loading}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading && items.length === 0 ? (
            <div className="flex justify-center py-8">
              <Loader label="Loading audit logs..." />
            </div>
          ) : items.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">
              No audit events recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-zinc-200">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500">
                  <tr>
                    <th className="px-4 py-2.5">Event</th>
                    <th className="px-4 py-2.5">Actor</th>
                    <th className="px-4 py-2.5">Resource</th>
                    <th className="px-4 py-2.5">IP Address</th>
                    <th className="px-4 py-2.5">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-zinc-50">
                      <td className="px-4 py-2.5">
                        <Badge variant={getActionBadgeVariant(item.action)}>
                          {item.action}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-zinc-700">
                        {item.actorEmail ?? "System"}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-zinc-600">
                        <span className="font-medium text-zinc-800">
                          {item.resourceType}
                        </span>
                        {item.resourceId ? ` · ${item.resourceId.slice(0, 12)}` : ""}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-zinc-500">
                        {item.ipAddress ?? "—"}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-zinc-500">
                        {new Date(item.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-zinc-500">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1 || loading}
                  onClick={() => loadPage(page - 1)}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages || loading}
                  onClick={() => loadPage(page + 1)}
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
