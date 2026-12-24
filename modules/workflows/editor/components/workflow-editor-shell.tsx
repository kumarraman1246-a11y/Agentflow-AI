"use client";

import { ReactFlowProvider } from "@xyflow/react";
import { Layers, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";

import type { WorkflowDefinition } from "@/modules/workflows/definitions/workflow.types";
import type { DryRunWorkflowResult } from "@/modules/workflows/engine/workflow-dry-run.service";
import { useWorkflowEditor } from "@/modules/workflows/editor/hooks/use-workflow-editor";

import { FriendlyInputBuilder } from "./friendly-input-builder";
import { NodeConfigPanel } from "./node-config-panel";
import { NodeLibrary } from "./node-library";
import { WorkflowCanvas } from "./workflow-canvas";
import { WorkflowToolbar } from "./workflow-toolbar";
import { HumanReadableOutput } from "@/modules/workflows/monitoring/components/human-readable-output";

interface WorkflowEditorShellProps {
  initialWorkflow: WorkflowDefinition;
}

interface ConversationOption {
  id: string;
  title: string;
}

interface NodeExecutionSummary {
  node_id: string;
  node_type: string;
  status: string;
  output?: unknown;
  error?: unknown;
}

interface ExecutionDetails {
  status: string;
  nodeExecutions: NodeExecutionSummary[];
  completedAt?: string | null;
  pendingApproval?: {
    approvalId: string;
    nodeId: string;
    source: string;
  } | null;
}

const TERMINAL_EXECUTION_STATUSES = new Set([
  "completed",
  "failed",
  "cancelled",
  "awaiting_approval",
  "waiting_for_clarification",
]);

export function WorkflowEditorShell({
  initialWorkflow,
}: WorkflowEditorShellProps) {
  const editor = useWorkflowEditor(initialWorkflow);

  const [testModalOpen, setTestModalOpen] = useState(false);
  const [sampleInput, setSampleInput] = useState<Record<string, unknown>>({
    amount: 250,
    customerName: "Ada Lovelace",
  });
  const [sampleInputValid, setSampleInputValid] = useState(true);
  const [dryRunResult, setDryRunResult] =
    useState<DryRunWorkflowResult | null>(null);

  const [executeModalOpen, setExecuteModalOpen] = useState(false);
  const [conversations, setConversations] = useState<ConversationOption[]>([]);
  const [selectedConversationId, setSelectedConversationId] = useState("");
  const [executeInput, setExecuteInput] = useState<Record<string, unknown>>({});
  const [executeInputValid, setExecuteInputValid] = useState(true);
  const [lastExecution, setLastExecution] = useState<{
    executionId: string;
    status: string;
  } | null>(null);
  const [executionDetails, setExecutionDetails] =
    useState<ExecutionDetails | null>(null);
  const [isResuming, setIsResuming] = useState(false);
  const [pollNonce, setPollNonce] = useState(0);
  const handledApprovalIdsRef = useRef<Set<string>>(new Set());
  const [mobilePanel, setMobilePanel] = useState<
    "none" | "library" | "inspector"
  >("none");
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [versions, setVersions] = useState<
    Array<{ id: string; version: number; name: string; createdAt: string }>
  >([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [restoringVersionId, setRestoringVersionId] = useState<string | null>(
    null,
  );
  const [generateModalOpen, setGenerateModalOpen] = useState(false);
  const [generatePrompt, setGeneratePrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);

  async function handleGenerateWorkflow() {
    const trimmed = generatePrompt.trim();
    if (!trimmed) {
      toast.error("Describe the workflow you want to generate.");
      return;
    }

    setIsGenerating(true);
    try {
      const res = await fetch("/api/workflows/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: trimmed,
          workflowId: editor.metadata.id,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        error?: string;
        workflow?: WorkflowDefinition;
      };

      if (!res.ok || !data.success || !data.workflow) {
        toast.error(data.error ?? "Failed to generate workflow.");
        return;
      }

      editor.replaceDefinition(data.workflow);
      setGenerateModalOpen(false);
      setGeneratePrompt("");
      toast.success(
        `Generated ${data.workflow.nodes.length} nodes. Review and click Save to persist.`,
      );
    } catch {
      toast.error("Failed to generate workflow.");
    } finally {
      setIsGenerating(false);
    }
  }

  async function openHistoryModal() {
    setHistoryModalOpen(true);
    setLoadingVersions(true);
    try {
      const res = await fetch(`/api/workflows/${editor.metadata.id}/versions`);
      const data = (await res.json()) as {
        success?: boolean;
        versions?: Array<{
          id: string;
          version: number;
          name: string;
          createdAt: string;
        }>;
      };
      if (data.success && data.versions) {
        setVersions(data.versions);
      }
    } catch {
      toast.error("Failed to load version history.");
    } finally {
      setLoadingVersions(false);
    }
  }

  async function handleRestoreVersion(versionId: string) {
    setRestoringVersionId(versionId);
    try {
      const res = await fetch(`/api/workflows/${editor.metadata.id}/versions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ versionId }),
      });
      const data = (await res.json()) as { success?: boolean; error?: string };
      if (!res.ok || !data.success) {
        toast.error(data.error ?? "Failed to restore version.");
        return;
      }
      toast.success("Workflow version restored. Reloading...");
      window.location.reload();
    } catch {
      toast.error("Failed to restore version.");
    } finally {
      setRestoringVersionId(null);
    }
  }

  useEffect(() => {
    if (!executeModalOpen) return;

    fetch("/api/conversations")
      .then((res) => res.json())
      .then((resBody: { data?: ConversationOption[]; conversations?: ConversationOption[] }) => {
        const list = resBody.data ?? resBody.conversations ?? [];
        setConversations(list);
        if (list.length > 0 && !selectedConversationId) {
          setSelectedConversationId(list[0].id);
        }
      })
      .catch(() => {
        // User can still create a new conversation automatically.
      });
  }, [executeModalOpen, selectedConversationId]);

  const activeExecutionId = lastExecution?.executionId ?? null;

  useEffect(() => {
    if (!executeModalOpen || !activeExecutionId) {
      return;
    }

    const executionId = activeExecutionId;
    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    async function pollExecutionStatus() {
      try {
        const res = await fetch(
          `/api/workflows/executions/${executionId}`,
        );
        if (!res.ok) return;
        const body = (await res.json()) as {
          success?: boolean;
          execution?: {
            status: string;
            completedAt?: string | null;
            state?: {
              pendingApproval?: {
                approvalId: string;
                nodeId: string;
                source: string;
              } | null;
            };
          };
          nodeExecutions?: NodeExecutionSummary[];
        };

        if (cancelled || !body.success || !body.execution) return;

        const nextStatus = body.execution.status;
        const incomingApproval = body.execution.state?.pendingApproval ?? null;
        const isStaleHandledApproval =
          nextStatus === "awaiting_approval" &&
          incomingApproval?.approvalId !== undefined &&
          handledApprovalIdsRef.current.has(incomingApproval.approvalId);

        const effectiveStatus = isStaleHandledApproval ? "running" : nextStatus;

        setExecutionDetails({
          status: effectiveStatus,
          nodeExecutions: body.nodeExecutions ?? [],
          completedAt: body.execution.completedAt ?? null,
          pendingApproval: isStaleHandledApproval ? null : incomingApproval,
        });
        setLastExecution((prev) =>
          prev ? { ...prev, status: effectiveStatus } : prev,
        );

        if (isStaleHandledApproval || !TERMINAL_EXECUTION_STATUSES.has(nextStatus)) {
          timerId = setTimeout(() => {
            void pollExecutionStatus();
          }, isStaleHandledApproval ? 800 : 1500);
        }
      } catch {
        if (!cancelled) {
          timerId = setTimeout(() => {
            void pollExecutionStatus();
          }, 2500);
        }
      }
    }

    void pollExecutionStatus();

    return () => {
      cancelled = true;
      if (timerId) {
        clearTimeout(timerId);
      }
    };
  }, [executeModalOpen, activeExecutionId, pollNonce]);

  async function handleApprovalDecision(decision: "approve" | "reject") {
    const executionId = lastExecution?.executionId;
    const approvalId = executionDetails?.pendingApproval?.approvalId;
    if (!executionId || !approvalId || isResuming) {
      return;
    }

    handledApprovalIdsRef.current.add(approvalId);
    setIsResuming(true);
    try {
      const endpoint =
        decision === "approve"
          ? `/api/workflows/executions/${executionId}/resume`
          : `/api/workflows/executions/${executionId}/reject`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approvalId }),
      });
      const data = (await res.json()) as { success?: boolean; error?: string };
      if (!res.ok || !data.success) {
        handledApprovalIdsRef.current.delete(approvalId);
        toast.error(
          data.error ??
            `Failed to ${decision === "approve" ? "resume" : "reject"} workflow execution.`,
        );
        setPollNonce((n) => n + 1);
        return;
      }

      toast.success(
        decision === "approve"
          ? "Approval granted. Resuming workflow..."
          : "Approval rejected. Workflow cancelled.",
      );
      setExecutionDetails((prev) =>
        prev ? { ...prev, pendingApproval: null, status: decision === "approve" ? "running" : "cancelled" } : prev,
      );
      setLastExecution((prev) =>
        prev
          ? { ...prev, status: decision === "approve" ? "running" : "cancelled" }
          : prev,
      );
      setPollNonce((n) => n + 1);
    } catch {
      handledApprovalIdsRef.current.delete(approvalId);
      toast.error("Network error while processing approval.");
    } finally {
      setIsResuming(false);
    }
  }

  async function handleRunTest() {
    if (!sampleInputValid) {
      toast.error("Please fix the sample trigger input before running.");
      return;
    }

    const res = await editor.runDryTest(sampleInput);
    if (res) {
      setDryRunResult(res);
    }
  }

  async function handleRunExecution() {
    if (!executeInputValid) {
      toast.error("Please fix the trigger input before executing.");
      return;
    }
    const parsedInput = executeInput;

    if (editor.metadata.status !== "published" || editor.isDirty) {
      const saved = await editor.saveWorkflow({ status: "published" });
      if (!saved) return;
    }

    let conversationId = selectedConversationId;
    if (!conversationId) {
      const convRes = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `Workflow: ${editor.metadata.name}`,
        }),
      });
      const convData = (await convRes.json()) as {
        data?: { id: string };
        conversation?: { id: string };
        error?: string;
      };
      const createdId = convData.data?.id ?? convData.conversation?.id;
      if (!convRes.ok || !createdId) {
        toast.error(
          convData.error ?? "Failed to create conversation for workflow execution.",
        );
        return;
      }
      conversationId = createdId;
      setSelectedConversationId(conversationId);
    }

    const normalizedTriggerInput =
      "payload" in parsedInput &&
      "triggeredAt" in parsedInput &&
      "source" in parsedInput
        ? parsedInput
        : {
            payload: parsedInput,
            triggeredAt: new Date().toISOString(),
            source: "manual",
          };

    setExecutionDetails(null);
    const result = await editor.executeWorkflow({
      conversationId,
      triggerInput: normalizedTriggerInput,
    });
    if (result) {
      setLastExecution(result);
    }
  }

  return (
    <div className="-m-4 flex h-[calc(100dvh-3.5rem)] flex-col overflow-hidden bg-zinc-50 sm:-m-6 lg:-m-8">
      <WorkflowToolbar
        metadata={editor.metadata}
        isDirty={editor.isDirty}
        isSaving={editor.isSaving}
        isTesting={editor.isTesting}
        isExecuting={editor.isExecuting}
        validation={editor.validation}
        onUpdateMetadata={editor.updateMetadata}
        onValidate={() => {
          const result = editor.validate();
          if (result.valid) {
            toast.success("Workflow is valid.");
          } else {
            toast.error(
              `${result.errors.length} validation error(s) found.`,
            );
          }
        }}
        onSave={() => void editor.saveWorkflow()}
        onOpenTest={() => {
          setDryRunResult(null);
          setTestModalOpen(true);
        }}
        onOpenExecute={() => {
          setLastExecution(null);
          setExecuteModalOpen(true);
        }}
        onOpenHistory={() => void openHistoryModal()}
        onOpenGenerate={() => setGenerateModalOpen(true)}
      />

      {/* Mobile & Tablet Panel Switcher (<1024px) */}
      <div className="flex items-center justify-between gap-2 border-b border-zinc-200 bg-white px-3 py-1.5 lg:hidden">
        <Button
          type="button"
          variant={mobilePanel === "library" ? "default" : "outline"}
          size="xs"
          onClick={() =>
            setMobilePanel((prev) => (prev === "library" ? "none" : "library"))
          }
        >
          <Layers className="h-3.5 w-3.5" />
          Nodes
        </Button>

        <span className="truncate text-[11px] text-zinc-500">
          {editor.selectedNode
            ? `Selected: ${editor.selectedNode.data.label}`
            : "Tap a node to configure"}
        </span>

        <Button
          type="button"
          variant={mobilePanel === "inspector" ? "default" : "outline"}
          size="xs"
          onClick={() =>
            setMobilePanel((prev) =>
              prev === "inspector" ? "none" : "inspector",
            )
          }
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Inspector
        </Button>
      </div>

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Docked Node Library */}
        <div className="hidden lg:flex">
          <NodeLibrary
            onAddNode={(nodeType) =>
              editor.addNodeAtPosition(nodeType, {
                x: 240 + editor.nodes.length * 24,
                y: 120 + editor.nodes.length * 40,
              })
            }
          />
        </div>

        {/* Mobile/Tablet Node Library Drawer */}
        {mobilePanel === "library" && (
          <div className="absolute inset-0 z-30 flex lg:hidden">
            <div className="relative z-10 flex h-full bg-white shadow-xl">
              <NodeLibrary
                onAddNode={(nodeType) => {
                  editor.addNodeAtPosition(nodeType, {
                    x: 160 + editor.nodes.length * 20,
                    y: 100 + editor.nodes.length * 32,
                  });
                  setMobilePanel("none");
                }}
              />
            </div>
            <div
              className="flex-1 bg-zinc-950/30"
              onClick={() => setMobilePanel("none")}
            />
          </div>
        )}

        <ReactFlowProvider>
          <WorkflowCanvas
            nodes={editor.nodes}
            edges={editor.edges}
            onNodesChange={editor.onNodesChange}
            onEdgesChange={editor.onEdgesChange}
            onConnect={editor.onConnect}
            isValidConnection={editor.isValidConnection}
            onSelectNode={editor.setSelectedNodeId}
            onDropNewNode={editor.addNodeAtPosition}
          />
        </ReactFlowProvider>

        {/* Desktop Docked Inspector */}
        <div className="hidden lg:flex">
          <NodeConfigPanel
            selectedNode={editor.selectedNode}
            metadata={editor.metadata}
            validationErrors={editor.validation.errors}
            onUpdateNodeData={editor.updateNodeData}
            onDeleteNode={editor.deleteNode}
            onUpdateMetadata={editor.updateMetadata}
          />
        </div>

        {/* Mobile/Tablet Inspector Drawer */}
        {mobilePanel === "inspector" && (
          <div className="absolute inset-0 z-30 flex justify-end lg:hidden">
            <div
              className="flex-1 bg-zinc-950/30"
              onClick={() => setMobilePanel("none")}
            />
            <div className="relative z-10 flex h-full max-w-[90vw] bg-white shadow-xl">
              <NodeConfigPanel
                selectedNode={editor.selectedNode}
                metadata={editor.metadata}
                validationErrors={editor.validation.errors}
                onUpdateNodeData={editor.updateNodeData}
                onDeleteNode={(id) => {
                  editor.deleteNode(id);
                  setMobilePanel("none");
                }}
                onUpdateMetadata={editor.updateMetadata}
              />
            </div>
          </div>
        )}
      </div>

      {testModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-5 py-3.5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Dry-Run Workflow Test
                </h3>
                <p className="text-xs text-slate-500">
                  Simulates graph routing and conditions without executing real
                  actions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTestModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <FriendlyInputBuilder
                title="Sample Trigger Input"
                description="Enter the details to test your workflow (no JSON required)."
                value={sampleInput}
                onChange={setSampleInput}
                onJsonValidityChange={setSampleInputValid}
              />

              {dryRunResult && (
                <div className="space-y-2 rounded-lg border bg-slate-50 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">
                      Simulation Trace ({dryRunResult.steps.length} steps)
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        dryRunResult.valid && !dryRunResult.error
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {dryRunResult.valid && !dryRunResult.error
                        ? "Passed"
                        : "Failed"}
                    </span>
                  </div>

                  {dryRunResult.error && (
                    <p className="text-xs text-red-700">{dryRunResult.error}</p>
                  )}

                  <div className="space-y-2">
                    {dryRunResult.steps.map((step, idx) => (
                      <div
                        key={`${step.nodeId}-${idx}`}
                        className="rounded border bg-white p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-800">
                            {idx + 1}. {step.nodeName} ({step.nodeType})
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                            {step.status}
                          </span>
                        </div>
                        {step.note && (
                          <p className="mt-1 text-[11px] text-slate-500">
                            {step.note}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t px-5 py-3">
              <button
                type="button"
                onClick={() => setTestModalOpen(false)}
                className="rounded-md border px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => void handleRunTest()}
                disabled={editor.isTesting}
                className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {editor.isTesting && <Loader size="xs" className="text-white" />}
                Run Dry Test
              </button>
            </div>
          </div>
        </div>
      )}

      {historyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-5 py-3.5">
              <h3 className="text-sm font-semibold text-slate-900">
                Version History
              </h3>
              <button
                type="button"
                onClick={() => setHistoryModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 divide-y overflow-y-auto p-4">
              {loadingVersions ? (
                <Loader centered label="Loading versions" />
              ) : versions.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No saved version snapshots yet. Click Save to record a
                  snapshot.
                </p>
              ) : (
                versions.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        v{v.version} — {v.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {new Date(v.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      loading={restoringVersionId === v.id}
                      onClick={() => void handleRestoreVersion(v.id)}
                    >
                      Restore
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {executeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-5 py-3.5">
              <h3 className="text-sm font-semibold text-slate-900">
                Execute Workflow (Phase 4 Engine)
              </h3>
              <button
                type="button"
                onClick={() => setExecuteModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              {editor.metadata.status !== "published" && (
                <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  This workflow is currently{" "}
                  <strong>{editor.metadata.status}</strong>. Running it will
                  automatically publish and save it first.
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700">
                  Conversation Context
                </label>
                <select
                  value={selectedConversationId}
                  onChange={(e) => setSelectedConversationId(e.target.value)}
                  className="w-full rounded-md border px-2.5 py-1.5 text-xs"
                >
                  <option value="">Create new conversation automatically</option>
                  {conversations.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <FriendlyInputBuilder
                title="Workflow Input Details"
                description="Provide any customer or request fields for this run (optional)."
                value={executeInput}
                onChange={setExecuteInput}
                onJsonValidityChange={setExecuteInputValid}
              />

              {lastExecution && (
                <div
                  className={`rounded-md border p-3 text-xs ${
                    lastExecution.status === "failed"
                      ? "border-red-200 bg-red-50 text-red-900"
                      : lastExecution.status === "completed"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border-slate-200 bg-slate-50 text-slate-900"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">
                      Execution Status: {lastExecution.status.replace(/_/g, " ")}
                    </p>
                    <span className="font-mono text-[11px]">
                      {lastExecution.executionId}
                    </span>
                  </div>

                  {lastExecution.status === "awaiting_approval" &&
                    executionDetails?.pendingApproval?.approvalId &&
                    (() => {
                      const pending = executionDetails.pendingApproval;
                      const pausedNode = editor.nodes.find(
                        (n) => n.id === pending.nodeId,
                      );
                      const nodeCfg = pausedNode?.data.config as
                        | { title?: string; description?: string }
                        | undefined;
                      const approvalTitle =
                        nodeCfg?.title ||
                        pausedNode?.data.label ||
                        "Approval Required";
                      const approvalDesc = nodeCfg?.description;

                      return (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded border border-amber-200 bg-amber-50 p-2.5 text-amber-950">
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-amber-900">
                              {approvalTitle}
                            </p>
                            {approvalDesc && (
                              <p className="mt-0.5 text-[11px] text-amber-800">
                                {approvalDesc}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleApprovalDecision("reject")}
                              disabled={isResuming}
                              className="rounded border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                            >
                              Reject
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleApprovalDecision("approve")}
                              disabled={isResuming}
                              className="rounded bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                            >
                              {isResuming ? "Processing..." : "Approve & Resume"}
                            </button>
                          </div>
                        </div>
                      );
                    })()}

                  {executionDetails &&
                    executionDetails.nodeExecutions.length > 0 && (
                      <div className="mt-2 max-h-48 space-y-1.5 overflow-y-auto border-t border-black/10 pt-2">
                        {executionDetails.nodeExecutions.map((node) => (
                          <div
                            key={node.node_id}
                            className="rounded border border-black/10 bg-white/80 p-2"
                          >
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-medium text-slate-800">
                                {node.node_id}{" "}
                                <span className="text-slate-500">
                                  ({node.node_type.replace(/_/g, " ")})
                                </span>
                              </span>
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold capitalize text-slate-700">
                                {node.status.replace(/_/g, " ")}
                              </span>
                            </div>
                            <HumanReadableOutput
                              output={node.output}
                              error={node.error}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t px-5 py-3">
              <button
                type="button"
                onClick={() => setExecuteModalOpen(false)}
                className="rounded-md border px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => void handleRunExecution()}
                disabled={editor.isExecuting}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {editor.isExecuting ? "Queueing..." : "Execute Workflow"}
              </button>
            </div>
          </div>
        </div>
      )}

      {generateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-5 py-3.5">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Generate Workflow with AI
                </h2>
                <p className="text-xs text-slate-500">
                  Describe the automation in plain English to replace the current canvas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGenerateModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5">
              <textarea
                rows={4}
                value={generatePrompt}
                onChange={(e) => setGeneratePrompt(e.target.value)}
                placeholder="e.g. When a webhook arrives, summarize the lead with AI, check if urgency is High, and notify Discord."
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 border-t px-5 py-3">
              <button
                type="button"
                onClick={() => setGenerateModalOpen(false)}
                className="rounded-md border px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleGenerateWorkflow()}
                disabled={isGenerating}
                className="inline-flex items-center gap-1.5 rounded-md bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
              >
                {isGenerating ? "Generating..." : "Generate Graph"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
