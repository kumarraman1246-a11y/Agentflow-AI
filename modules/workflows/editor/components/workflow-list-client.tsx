"use client";

import { Clock, Copy, LayoutTemplate, Plus, Search, Sparkles, Trash2, Webhook, Workflow } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  WORKFLOW_TEMPLATES,
  type WorkflowTemplateDescriptor,
} from "@/modules/workflows/definitions/workflow-templates";
import type {
  WorkflowSummary,
  WorkflowTriggerMode,
} from "@/modules/workflows/persistence/workflow.repository";
import {
  createWorkflow,
  deleteWorkflowById,
  fetchWorkflowTrigger,
  setWorkflows,
  updateWorkflowTrigger,
} from "@/modules/workflows/store/workflows.slice";

interface WorkflowListClientProps {
  initialWorkflows: WorkflowSummary[];
}

export function WorkflowListClient({
  initialWorkflows,
}: WorkflowListClientProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const {
    items: storedWorkflows,
    hasLoaded,
    creating,
    savingTrigger,
    deleting,
  } = useAppSelector((state) => state.workflows);
  const workflows = hasLoaded ? storedWorkflows : initialWorkflows;

  useEffect(() => {
    dispatch(setWorkflows(initialWorkflows));
  }, [dispatch, initialWorkflows]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [activeTab, setActiveTab] = useState<"all" | "schedules">("all");
  const [showTemplates, setShowTemplates] = useState(false);
  const [showAiGenerator, setShowAiGenerator] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [generatingAi, setGeneratingAi] = useState(false);
  const [triggerTarget, setTriggerTarget] = useState<WorkflowSummary | null>(null);
  const [triggerMode, setTriggerMode] = useState<WorkflowTriggerMode>("manual");
  const [cronExpr, setCronExpr] = useState("0 9 * * *");
  const [webhookSecret, setWebhookSecret] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WorkflowSummary | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workflows.filter((wf) => {
      if (activeTab === "schedules" && wf.triggerType !== "cron") {
        return false;
      }
      if (statusFilter !== "all" && wf.status !== statusFilter) {
        return false;
      }
      if (q && !wf.name.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [activeTab, search, statusFilter, workflows]);

  async function handleCreateWorkflow() {
    const id = `wf-${crypto.randomUUID().slice(0, 8)}`;
    const starter = {
      id,
      name: "Untitled Workflow",
      version: 1,
      status: "draft" as const,
      settings: {},
      nodes: [
        {
          id: `trigger-${crypto.randomUUID().slice(0, 8)}`,
          name: "Manual Trigger",
          type: "trigger" as const,
          position: { x: 240, y: 100 },
          config: { triggerType: "manual" as const },
        },
      ],
      edges: [],
    };

    const action = await dispatch(createWorkflow({ workflow: starter }));
    if (createWorkflow.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to create workflow.");
      return;
    }

    router.push(`/workflows/${id}`);
  }

  async function handleGenerateWithAi() {
    const trimmed = aiPrompt.trim();
    if (!trimmed) {
      toast.error("Describe the workflow you want to create.");
      return;
    }

    setGeneratingAi(true);
    try {
      const id = `wf-${crypto.randomUUID().slice(0, 8)}`;
      const res = await fetch("/api/workflows/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: trimmed, workflowId: id }),
      });

      const data = (await res.json()) as {
        success?: boolean;
        error?: string;
        workflow?: Parameters<typeof createWorkflow>[0]["workflow"];
        recommendedTrigger?: "manual" | "webhook" | "cron";
        recommendedCron?: string;
      };

      if (!res.ok || !data.success || !data.workflow) {
        toast.error(data.error ?? "Failed to generate workflow.");
        return;
      }

      const action = await dispatch(createWorkflow({ workflow: data.workflow }));
      if (createWorkflow.rejected.match(action)) {
        toast.error(action.payload ?? "Failed to save generated workflow.");
        return;
      }

      if (data.recommendedTrigger && data.recommendedTrigger !== "manual") {
        await dispatch(
          updateWorkflowTrigger({
            workflowId: id,
            triggerType: data.recommendedTrigger,
            cronExpression: data.recommendedCron ?? null,
          }),
        );
      }

      toast.success("AI workflow generated!");
      router.push(`/workflows/${id}`);
    } catch {
      toast.error("Failed to generate workflow.");
    } finally {
      setGeneratingAi(false);
    }
  }

  async function handleCreateFromTemplate(template: WorkflowTemplateDescriptor) {
    const id = `wf-${crypto.randomUUID().slice(0, 8)}`;
    const definition = template.build(id);

    const action = await dispatch(createWorkflow({ workflow: definition }));
    if (createWorkflow.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to create workflow from template.");
      return;
    }

    if (template.recommendedTrigger !== "manual") {
      await dispatch(
        updateWorkflowTrigger({
          workflowId: id,
          triggerType: template.recommendedTrigger,
          cronExpression: template.recommendedCron ?? null,
        }),
      );
    }

    toast.success(`Created "${template.title}" from template.`);
    router.push(`/workflows/${id}`);
  }

  async function openTriggerSettings(wf: WorkflowSummary) {
    setTriggerTarget(wf);
    setTriggerMode(wf.triggerType ?? "manual");
    setCronExpr(wf.cronExpression ?? "0 9 * * *");
    setWebhookSecret(null);

    const action = await dispatch(fetchWorkflowTrigger(wf.id));
    if (fetchWorkflowTrigger.fulfilled.match(action) && action.payload) {
      setTriggerMode(action.payload.triggerType);
      setCronExpr(action.payload.cronExpression ?? "0 9 * * *");
      setWebhookSecret(action.payload.webhookSecret);
    }
  }

  async function saveTriggerSettings(rotateSecret = false) {
    if (!triggerTarget) return;
    const action = await dispatch(
      updateWorkflowTrigger({
        workflowId: triggerTarget.id,
        triggerType: triggerMode,
        cronExpression: triggerMode === "cron" ? cronExpr : null,
        rotateSecret,
      }),
    );
    if (updateWorkflowTrigger.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to update trigger.");
      return;
    }
    setWebhookSecret(action.payload.trigger.webhookSecret);
    toast.success("Workflow trigger updated.");
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const action = await dispatch(deleteWorkflowById(deleteTarget.id));
    if (deleteWorkflowById.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to delete workflow.");
      return;
    }
    toast.success("Workflow deleted.");
    setDeleteTarget(null);
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
            Workflows
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Build, validate, test, and execute visual AI automation workflows.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setShowAiGenerator((v) => !v);
              setShowTemplates(false);
            }}
            disabled={creating || generatingAi}
          >
            <Sparkles className="h-3.5 w-3.5 text-violet-600" />
            Generate with AI
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setShowTemplates((v) => !v);
              setShowAiGenerator(false);
            }}
            disabled={creating}
          >
            <LayoutTemplate className="h-3.5 w-3.5" />
            Templates
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => void handleCreateWorkflow()}
            loading={creating}
          >
            {!creating && <Plus className="h-3.5 w-3.5" />}
            New Workflow
          </Button>
        </div>
      </div>

      {showAiGenerator && (
        <div className="space-y-3 rounded-lg border border-violet-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Generate Workflow with AI
              </h2>
              <p className="text-xs text-zinc-500">
                Describe what you want to automate in plain English and open it in the visual editor.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowAiGenerator(false)}
            >
              Close
            </Button>
          </div>
          <textarea
            rows={3}
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="e.g. Every morning at 9am fetch Hacker News RSS, summarize the top 5 AI stories, and send them to Telegram."
            className="w-full rounded-md border border-zinc-300 px-3 py-2 text-xs text-zinc-900 focus:border-zinc-500 focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {[
                "Webhook lead intake → AI qualify → Discord alert",
                "Daily 9am RSS digest → AI summary → Telegram",
                "Search customer → AI email draft → Approval → Gmail",
              ].map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => setAiPrompt(example)}
                  className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] text-zinc-600 hover:bg-zinc-100"
                >
                  {example}
                </button>
              ))}
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => void handleGenerateWithAi()}
              loading={generatingAi}
            >
              {!generatingAi && <Sparkles className="h-3.5 w-3.5" />}
              Generate Workflow
            </Button>
          </div>
        </div>
      )}

      {showTemplates && (
        <div className="space-y-3 rounded-lg border border-zinc-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Starter Workflow Templates
              </h2>
              <p className="text-xs text-zinc-500">
                Launch a pre-built automation in 1 click using free integrations.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowTemplates(false)}
            >
              Close
            </Button>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {WORKFLOW_TEMPLATES.map((tpl) => (
              <div
                key={tpl.id}
                className="flex flex-col justify-between rounded-lg border border-zinc-200 bg-zinc-50 p-3.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-zinc-500">
                      {tpl.category}
                    </span>
                    <Badge variant="neutral" className="capitalize">
                      {tpl.recommendedTrigger}
                    </Badge>
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-zinc-900">
                    {tpl.title}
                  </h3>
                  <p className="mt-1 text-xs text-zinc-600">{tpl.description}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  className="mt-3 w-full"
                  disabled={creating}
                  onClick={() => void handleCreateFromTemplate(tpl)}
                >
                  Use Template
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {triggerTarget && (
        <div className="space-y-3 rounded-lg border border-zinc-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Trigger Settings — {triggerTarget.name}
              </h2>
              <p className="text-xs text-zinc-500">
                Choose how this workflow starts: manually, via HTTP Webhook, or on a Cron schedule.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setTriggerTarget(null)}
            >
              Close
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(["manual", "webhook", "cron"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setTriggerMode(mode)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium capitalize ${
                  triggerMode === mode
                    ? "border-zinc-900 bg-zinc-900 text-white"
                    : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                {mode === "webhook" && <Webhook className="h-3.5 w-3.5" />}
                {mode === "cron" && <Clock className="h-3.5 w-3.5" />}
                {mode}
              </button>
            ))}
          </div>

          {triggerMode === "cron" && (
            <div className="space-y-2">
              <label className="block text-xs font-medium text-zinc-700">
                5-Field Cron Expression (e.g. <code>0 9 * * *</code> for daily at 9:00 AM)
              </label>
              <div className="flex flex-wrap gap-2">
                <Input
                  value={cronExpr}
                  onChange={(e) => setCronExpr(e.target.value)}
                  placeholder="0 9 * * *"
                  className="max-w-xs font-mono text-xs"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCronExpr("*/15 * * * *")}
                >
                  Every 15m
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCronExpr("0 9 * * *")}
                >
                  Daily 9 AM
                </Button>
              </div>
            </div>
          )}

          {triggerMode === "webhook" && (
            <div className="space-y-2 rounded-md border bg-zinc-50 p-3 text-xs">
              <p className="font-medium text-zinc-800">
                Webhook Endpoint (POST JSON):
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 truncate rounded bg-white px-2 py-1 border">
                  {typeof window !== "undefined" ? window.location.origin : ""}/api/webhooks/workflows/{triggerTarget.id}
                </code>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const url = `${window.location.origin}/api/webhooks/workflows/${triggerTarget.id}`;
                    void navigator.clipboard.writeText(url);
                    toast.success("Webhook URL copied.");
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
              {webhookSecret && (
                <div className="flex items-center gap-2">
                  <span className="text-zinc-600">Header <code>x-webhook-secret</code>:</span>
                  <code className="flex-1 truncate rounded bg-white px-2 py-1 border">
                    {webhookSecret}
                  </code>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      void navigator.clipboard.writeText(webhookSecret);
                      toast.success("Webhook secret copied.");
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </div>
          )}

          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              loading={savingTrigger}
              onClick={() => void saveTriggerSettings(false)}
            >
              Save Trigger
            </Button>
            {triggerMode === "webhook" && webhookSecret && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={savingTrigger}
                onClick={() => void saveTriggerSettings(true)}
              >
                Rotate Secret
              </Button>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="inline-flex rounded-lg border border-zinc-200 bg-white p-0.5">
          <button
            type="button"
            onClick={() => setActiveTab("all")}
            className={`cursor-pointer rounded-md px-3 py-1 text-xs font-medium ${
              activeTab === "all"
                ? "bg-zinc-900 text-white"
                : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            All Workflows ({workflows.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("schedules")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium ${
              activeTab === "schedules"
                ? "bg-zinc-900 text-white"
                : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            Schedules ({workflows.filter((w) => w.triggerType === "cron").length})
          </button>
        </div>

        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search workflows..."
            className="pl-9"
          />
        </div>

        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="sm:w-44"
        >
          <option value="all">All statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Workflow className="h-5 w-5" />}
          title="No workflows found"
          description={
            workflows.length === 0
              ? "Create your first visual workflow to automate agents, conditions, and approvals."
              : "No workflows match your current search or status filter."
          }
          action={
            workflows.length === 0 ? (
              <Button
                type="button"
                size="sm"
                onClick={() => void handleCreateWorkflow()}
                disabled={creating}
              >
                <Plus className="h-3.5 w-3.5" />
                Create Workflow
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((wf) => (
            <div
              key={wf.id}
              className="flex flex-col justify-between rounded-lg border border-zinc-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:border-zinc-300"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/workflows/${wf.id}`}
                    className="truncate text-sm font-semibold text-zinc-900 hover:underline"
                  >
                    {wf.name}
                  </Link>
                  <Badge
                    variant={
                      wf.status === "published"
                        ? "success"
                        : wf.status === "archived"
                          ? "neutral"
                          : "warning"
                    }
                    className="capitalize"
                  >
                    {wf.status}
                  </Badge>
                </div>

                {wf.description && (
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-zinc-500">
                    {wf.description}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3 text-xs text-zinc-500">
                <span>
                  {wf.nodeCount} nodes · {wf.edgeCount} edges · v{wf.version}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void openTriggerSettings(wf)}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900"
                    title="Configure Webhook or Cron trigger"
                  >
                    {wf.triggerType === "webhook" ? (
                      <Webhook className="h-3 w-3" />
                    ) : wf.triggerType === "cron" ? (
                      <Clock className="h-3 w-3" />
                    ) : null}
                    <span className="capitalize">{wf.triggerType ?? "manual"}</span>
                  </button>
                  <Link
                    href={`/workflows/${wf.id}`}
                    className="inline-flex h-7 items-center rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900"
                  >
                    Edit
                  </Link>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setDeleteTarget(wf)}
                    aria-label={`Delete ${wf.name}`}
                    className="text-zinc-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete workflow"
        description={`Delete workflow "${deleteTarget?.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        loading={deleting}
      />
    </div>
  );
}
