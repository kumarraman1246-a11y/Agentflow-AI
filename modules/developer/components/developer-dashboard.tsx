"use client";

import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Key,
  Plus,
  RefreshCw,
  Trash2,
  Webhook,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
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
import {
  createApiKey,
  fetchApiKeys,
  fetchWebhookLogs,
  revokeApiKey,
  type WebhookLogItem,
} from "@/modules/developer/store/developer.slice";
import {
  fetchAllWorkspaces,
  setActiveWorkspaceId,
} from "@/modules/workspaces/store/workspaces.slice";

export function DeveloperDashboard() {
  const dispatch = useAppDispatch();
  const { items: workspaces, activeWorkspaceId } = useAppSelector(
    (state) => state.workspaces,
  );
  const {
    apiKeys,
    loadingKeys,
    creatingKey,
    webhookLogs,
    loadingLogs,
    logsPage,
    logsTotalPages,
    logsTotal,
  } = useAppSelector((state) => state.developer);

  const [keyName, setKeyName] = useState("");
  const [expiresInDays, setExpiresInDays] = useState("90");
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [logStatusFilter, setLogStatusFilter] = useState("all");
  const [selectedLog, setSelectedLog] = useState<WebhookLogItem | null>(null);

  useEffect(() => {
    void dispatch(fetchAllWorkspaces());
    void dispatch(fetchWebhookLogs({ page: 1, status: "all" }));
  }, [dispatch]);

  useEffect(() => {
    if (activeWorkspaceId) {
      void dispatch(fetchApiKeys(activeWorkspaceId));
    }
  }, [dispatch, activeWorkspaceId]);

  async function handleCreateKey(e: FormEvent) {
    e.preventDefault();
    if (!activeWorkspaceId || !keyName.trim()) return;

    const days = expiresInDays === "never" ? null : Number(expiresInDays);
    const action = await dispatch(
      createApiKey({
        workspaceId: activeWorkspaceId,
        name: keyName.trim(),
        scopes: ["workflows:execute", "workflows:read"],
        expiresInDays: days,
      }),
    );

    if (createApiKey.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to create API key.");
      return;
    }

    setRevealedKey(action.payload.plaintextKey);
    setKeyName("");
    toast.success("API key created. Copy it now—it won't be shown again.");
  }

  async function handleRevoke(keyId: string) {
    if (!activeWorkspaceId) return;
    const action = await dispatch(
      revokeApiKey({ workspaceId: activeWorkspaceId, keyId }),
    );
    if (revokeApiKey.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to revoke API key.");
      return;
    }
    toast.success("API key revoked.");
  }

  function handleCopySecret() {
    if (!revealedKey) return;
    void navigator.clipboard.writeText(revealedKey);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  }

  function handleLogsPage(page: number) {
    void dispatch(fetchWebhookLogs({ page, status: logStatusFilter }));
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
          API Keys &amp; Webhook Logs
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Generate scoped workspace API keys for external workflow triggers and
          inspect incoming webhook request/response logs.
        </p>
      </div>

      {/* API Keys */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Key className="h-4 w-4 text-zinc-500" />
              Workspace API Keys
            </CardTitle>
            <CardDescription>
              Use <code className="rounded bg-zinc-100 px-1 py-0.5 text-xs">Authorization: Bearer af_live_...</code>{" "}
              when calling workflow webhook endpoints.
            </CardDescription>
          </div>
          {workspaces.length > 0 && (
            <Select
              value={activeWorkspaceId}
              onChange={(e) => dispatch(setActiveWorkspaceId(e.target.value))}
              className="w-52"
              aria-label="Workspace selector"
            >
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
            </Select>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={handleCreateKey}
            className="flex flex-wrap items-center gap-2"
          >
            <Input
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              placeholder="e.g. Zapier Production Trigger"
              className="min-w-[220px] flex-1"
              required
            />
            <Select
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(e.target.value)}
              className="w-40"
              aria-label="Key expiration"
            >
              <option value="30">Expires in 30 days</option>
              <option value="90">Expires in 90 days</option>
              <option value="365">Expires in 1 year</option>
              <option value="never">No expiration</option>
            </Select>
            <Button type="submit" disabled={creatingKey || !activeWorkspaceId}>
              {creatingKey ? (
                <Loader size="sm" />
              ) : (
                <Plus className="mr-1.5 h-4 w-4" />
              )}
              Create API Key
            </Button>
          </form>

          {revealedKey && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-emerald-900">
                  New API Key Created (copy now, shown once)
                </p>
                <p className="mt-1 break-all font-mono text-xs text-emerald-800">
                  {revealedKey}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopySecret}
              >
                {copiedKey ? (
                  <>
                    <Check className="mr-1 h-3.5 w-3.5 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="mr-1 h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </Button>
            </div>
          )}

          {loadingKeys ? (
            <div className="flex justify-center py-6">
              <Loader label="Loading API keys..." />
            </div>
          ) : apiKeys.length === 0 ? (
            <p className="py-4 text-center text-sm text-zinc-500">
              No API keys created for this workspace yet.
            </p>
          ) : (
            <div className="divide-y divide-zinc-200 rounded-lg border border-zinc-200">
              {apiKeys.map((key) => {
                const isRevoked = Boolean(key.revokedAt);
                return (
                  <div
                    key={key.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-zinc-900">
                          {key.name}
                        </span>
                        <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs text-zinc-600">
                          {key.keyPrefix}...
                        </code>
                        {isRevoked ? (
                          <Badge variant="danger">Revoked</Badge>
                        ) : (
                          <Badge variant="success">Active</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-zinc-500">
                        Scopes: {key.scopes.join(", ")} · Created{" "}
                        {new Date(key.createdAt).toLocaleDateString()}
                        {key.lastUsedAt
                          ? ` · Last used ${new Date(key.lastUsedAt).toLocaleString()}`
                          : " · Never used"}
                      </p>
                    </div>
                    {!isRevoked && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        onClick={() => void handleRevoke(key.id)}
                      >
                        <Trash2 className="mr-1 h-3.5 w-3.5" />
                        Revoke
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Webhook Logs */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Webhook className="h-4 w-4 text-zinc-500" />
              Incoming Webhook Logs ({logsTotal})
            </CardTitle>
            <CardDescription>
              Inspect incoming HTTP payloads, status codes, and linked workflow
              executions.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={logStatusFilter}
              onChange={(e) => {
                setLogStatusFilter(e.target.value);
                void dispatch(
                  fetchWebhookLogs({ page: 1, status: e.target.value }),
                );
              }}
              className="w-36"
              aria-label="Filter webhook logs"
            >
              <option value="all">All statuses</option>
              <option value="success">2xx Success</option>
              <option value="error">4xx / 5xx Errors</option>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleLogsPage(logsPage)}
              disabled={loadingLogs}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingLogs ? "animate-spin" : ""}`}
              />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {loadingLogs && webhookLogs.length === 0 ? (
            <div className="flex justify-center py-6">
              <Loader label="Loading webhook logs..." />
            </div>
          ) : webhookLogs.length === 0 ? (
            <p className="py-6 text-center text-sm text-zinc-500">
              No webhook requests recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-zinc-200">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500">
                  <tr>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Workflow</th>
                    <th className="px-4 py-2.5">Duration</th>
                    <th className="px-4 py-2.5">Execution</th>
                    <th className="px-4 py-2.5">Timestamp</th>
                    <th className="px-4 py-2.5 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {webhookLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-zinc-50">
                      <td className="px-4 py-2.5">
                        <Badge
                          variant={
                            log.statusCode >= 200 && log.statusCode < 300
                              ? "success"
                              : "danger"
                          }
                        >
                          {log.statusCode}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 font-medium text-zinc-900">
                        {log.workflowName}
                      </td>
                      <td className="px-4 py-2.5 text-zinc-600">
                        {log.durationMs} ms
                      </td>
                      <td className="px-4 py-2.5">
                        {log.executionId ? (
                          <Link
                            href={`/executions/${log.executionId}`}
                            className="text-xs font-medium text-blue-600 hover:underline"
                          >
                            View Run
                          </Link>
                        ) : (
                          <span className="text-xs text-zinc-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-zinc-500">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setSelectedLog(
                              selectedLog?.id === log.id ? null : log,
                            )
                          }
                        >
                          {selectedLog?.id === log.id ? "Hide" : "Payload"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {selectedLog && (
            <div className="grid gap-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4 md:grid-cols-2">
              <div>
                <p className="mb-1 text-xs font-semibold uppercase text-zinc-500">
                  Request Body
                </p>
                <pre className="max-h-48 overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100">
                  {JSON.stringify(selectedLog.requestBody ?? {}, null, 2)}
                </pre>
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold uppercase text-zinc-500">
                  Response Body
                </p>
                <pre className="max-h-48 overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100">
                  {JSON.stringify(selectedLog.responseBody ?? {}, null, 2)}
                </pre>
              </div>
            </div>
          )}

          {logsTotalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-zinc-500">
              <span>
                Page {logsPage} of {logsTotalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={logsPage <= 1 || loadingLogs}
                  onClick={() => handleLogsPage(logsPage - 1)}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={logsPage >= logsTotalPages || loadingLogs}
                  onClick={() => handleLogsPage(logsPage + 1)}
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
