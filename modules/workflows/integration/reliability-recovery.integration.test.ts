import { describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.GEMINI_API_KEY ??= "test-gemini-key";
});

vi.mock("@/modules/agents/services/tool-approval.service", () => ({
  getToolApproval: vi.fn(),
  createToolApproval: vi.fn(),
}));

vi.mock("@/modules/agents/services/agent-graph.service", () => ({
  resumeAgentExecution: vi.fn(),
  streamAgentExecution: vi.fn(),
}));

import { getToolApproval } from "@/modules/agents/services/tool-approval.service";
import type { WorkflowDefinition } from "@/modules/workflows/definitions/workflow.types";
import { NodeExecutorRegistry } from "@/modules/workflows/engine/node-executor.registry";
import { WorkflowEngine } from "@/modules/workflows/engine/workflow-engine";
import { initializeWorkflowExecution } from "@/modules/workflows/engine/workflow-execution.service";
import type { WorkflowExecutionLogEntry } from "@/modules/workflows/execution/execution.types";

function createPassThroughTriggerExecutor() {
  return {
    nodeType: "trigger" as const,
    execute: async () => ({
      status: "completed" as const,
      output: { triggered: true },
    }),
  };
}

function buildTestWorkflow(
  overrides?: Partial<WorkflowDefinition>,
): WorkflowDefinition {
  return {
    id: "wf-reliability-test",
    name: "Reliability Test Workflow",
    version: 1,
    status: "published",
    nodes: [
      {
        id: "trigger-1",
        name: "Trigger",
        type: "trigger",
        position: { x: 0, y: 0 },
        config: { triggerType: "manual" },
      },
      {
        id: "action-1",
        name: "Create Task",
        type: "action",
        position: { x: 200, y: 0 },
        idempotent: true,
        retryPolicy: {
          maxRetries: 2,
          initialDelayMs: 1,
          maxDelayMs: 5,
          backoffMultiplier: 1,
          jitter: false,
        },
        config: {
          toolName: "create_task",
          arguments: { title: "Follow up" },
        },
      },
    ],
    edges: [{ id: "e1", source: "trigger-1", target: "action-1" }],
    settings: {
      failureStrategy: "stop",
      maxRetries: 2,
    },
    ...overrides,
  };
}

describe("Phase 8 Reliability, Recovery & Approval Interruption Tests", () => {
  it("classifies transient thrown errors as recoverable, retries, and emits step-by-step logs", async () => {
    let attempts = 0;
    const logs: WorkflowExecutionLogEntry[] = [];

    const registry = new NodeExecutorRegistry();
    registry.register(createPassThroughTriggerExecutor());
    registry.register({
      nodeType: "action",
      execute: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw Object.assign(new Error("Request timed out"), {
            code: "ETIMEDOUT",
          });
        }
        return { status: "completed", output: { ok: true } };
      },
    });

    const engine = new WorkflowEngine(registry);
    const initialized = initializeWorkflowExecution({
      workflow: buildTestWorkflow(),
      userId: "user-1",
      conversationId: "conv-1",
    });

    const finalState = await engine.start({
      workflow: initialized.workflow,
      context: initialized.context,
      state: initialized.state,
      triggerInput: { source: "test" },
      onLog: (entry) => {
        logs.push(entry);
      },
    });

    expect(finalState.status).toBe("completed");
    expect(attempts).toBe(2);
    expect(logs.some((l) => l.eventType === "execution_started")).toBe(true);
    expect(
      logs.some(
        (l) => l.eventType === "node_retrying" && l.errorCategory === "timeout",
      ),
    ).toBe(true);
    expect(logs.some((l) => l.eventType === "execution_completed")).toBe(true);
  });

  it("stops immediately without retry on non-recoverable auth errors", async () => {
    let attempts = 0;
    const logs: WorkflowExecutionLogEntry[] = [];

    const registry = new NodeExecutorRegistry();
    registry.register(createPassThroughTriggerExecutor());
    registry.register({
      nodeType: "action",
      execute: async () => {
        attempts += 1;
        throw Object.assign(new Error("Unauthorized API key"), { status: 401 });
      },
    });

    const engine = new WorkflowEngine(registry);
    const initialized = initializeWorkflowExecution({
      workflow: buildTestWorkflow(),
      userId: "user-1",
      conversationId: "conv-1",
    });

    const finalState = await engine.start({
      workflow: initialized.workflow,
      context: initialized.context,
      state: initialized.state,
      triggerInput: {},
      onLog: (entry) => {
        logs.push(entry);
      },
    });

    expect(finalState.status).toBe("failed");
    expect(attempts).toBe(1);
    expect(finalState.lastError?.category).toBe("auth_error");
    expect(
      logs.some(
        (l) => l.eventType === "node_failed" && l.errorCategory === "auth_error",
      ),
    ).toBe(true);
  });

  it("halts mid-execution and transitions to cancelled when AbortSignal fires", async () => {
    const controller = new AbortController();
    const logs: WorkflowExecutionLogEntry[] = [];
    let actionExecuted = false;

    const registry = new NodeExecutorRegistry();
    registry.register({
      nodeType: "trigger",
      execute: async () => {
        controller.abort();
        return { status: "completed", output: { triggered: true } };
      },
    });
    registry.register({
      nodeType: "action",
      execute: async () => {
        actionExecuted = true;
        return { status: "completed", output: {} };
      },
    });

    const engine = new WorkflowEngine(registry);
    const initialized = initializeWorkflowExecution({
      workflow: buildTestWorkflow(),
      userId: "user-1",
      conversationId: "conv-1",
    });

    const finalState = await engine.start({
      workflow: initialized.workflow,
      context: { ...initialized.context, signal: controller.signal },
      state: initialized.state,
      triggerInput: {},
      onLog: (entry) => {
        logs.push(entry);
      },
    });

    expect(finalState.status).toBe("cancelled");
    expect(actionExecuted).toBe(false);
    expect(logs.some((l) => l.eventType === "execution_cancelled")).toBe(true);
  });

  it("handles approval interruption and rejects expired approvals cleanly", async () => {
    const workflow = buildTestWorkflow();

    const registry = new NodeExecutorRegistry();
    registry.register(createPassThroughTriggerExecutor());
    registry.register({
      nodeType: "action",
      execute: async () => ({
        status: "awaiting_approval",
        pendingApproval: {
          approvalId: "appr-1",
          toolCallId: "tc-approval-1",
        },
      }),
    });

    const engine = new WorkflowEngine(registry);
    const initialized = initializeWorkflowExecution({
      workflow,
      userId: "user-1",
      conversationId: "conv-1",
    });

    const pausedState = await engine.start({
      workflow: initialized.workflow,
      context: initialized.context,
      state: initialized.state,
      triggerInput: {},
    });

    expect(pausedState.status).toBe("awaiting_approval");
    expect(pausedState.pendingApproval?.approvalId).toBe("appr-1");

    vi.mocked(getToolApproval).mockResolvedValueOnce({
      id: "appr-1",
      status: "approved",
      conversation_id: "conv-1",
      tool_call_id: "tc-approval-1",
      expires_at: new Date(Date.now() - 60_000),
      thread_id: null,
    } as never);

    await expect(
      engine.resume({
        workflow: initialized.workflow,
        context: initialized.context,
        state: pausedState,
        approvalId: "appr-1",
      }),
    ).rejects.toThrow("The approval is not approved or is no longer valid.");
  });
});
