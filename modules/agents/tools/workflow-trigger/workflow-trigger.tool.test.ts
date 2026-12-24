import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGetWorkflowDefinition = vi.fn();
const mockListWorkflowDefinitions = vi.fn();
const mockInitializeWorkflowExecution = vi.fn();
const mockCreateWorkflowExecutionRecord = vi.fn();
const mockEnqueueWorkflowExecutionJob = vi.fn();

vi.mock("@/modules/workflows/persistence/workflow.repository", () => ({
  getWorkflowDefinition: (...args: unknown[]) => mockGetWorkflowDefinition(...args),
  listWorkflowDefinitions: (...args: unknown[]) => mockListWorkflowDefinitions(...args),
  createWorkflowExecutionRecord: (...args: unknown[]) => mockCreateWorkflowExecutionRecord(...args),
}));

vi.mock("@/modules/workflows/engine/workflow-execution.service", () => ({
  initializeWorkflowExecution: (...args: unknown[]) => mockInitializeWorkflowExecution(...args),
}));

vi.mock("@/modules/workflows/queue/workflow-execution.queue", () => ({
  enqueueWorkflowExecutionJob: (...args: unknown[]) => mockEnqueueWorkflowExecutionJob(...args),
}));

import { workflowTriggerTool } from "./workflow-trigger.tool";

describe("workflowTriggerTool", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("resolves a workflow by name, creates an execution record, and enqueues it", async () => {
    mockListWorkflowDefinitions.mockResolvedValueOnce([
      {
        id: "wf-lead",
        name: "Lead Intake",
        status: "published",
        triggerType: "manual",
        version: 1,
        nodeCount: 2,
      },
    ]);
    mockGetWorkflowDefinition.mockResolvedValueOnce({
      id: "wf-lead",
      name: "Lead Intake",
      version: 1,
      status: "published",
      settings: {},
      nodes: [],
      edges: [],
    });
    mockInitializeWorkflowExecution.mockReturnValueOnce({
      workflow: { id: "wf-lead", name: "Lead Intake", version: 1 },
      context: { userId: "user-1", conversationId: "conv-1" },
      state: { executionId: "exec-123", status: "queued" },
    });

    const result = await workflowTriggerTool.execute(
      { workflowName: "Lead Intake", triggerInput: { customerName: "Ada" } },
      { userId: "user-1", conversationId: "conv-1", workspaceId: "ws-1" },
    );

    expect(mockCreateWorkflowExecutionRecord).toHaveBeenCalledTimes(1);
    expect(mockEnqueueWorkflowExecutionJob).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      executionId: "exec-123",
      workflowId: "wf-lead",
      workflowName: "Lead Intake",
      status: "queued",
      monitoringUrl: "/executions/exec-123",
    });
  });
});
