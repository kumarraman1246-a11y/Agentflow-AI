import { beforeEach, describe, expect, it, vi } from "vitest";

const mockListWorkflowDefinitions = vi.fn();

vi.mock("@/modules/workflows/persistence/workflow.repository", () => ({
  listWorkflowDefinitions: (...args: unknown[]) =>
    mockListWorkflowDefinitions(...args),
}));

import { workflowListTool } from "./workflow-list.tool";

describe("workflowListTool", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("lists workflows for the authenticated user", async () => {
    mockListWorkflowDefinitions.mockResolvedValueOnce([
      {
        id: "wf-1",
        name: "Lead Intake",
        description: "Qualify leads",
        status: "published",
        triggerType: "webhook",
        version: 2,
        nodeCount: 3,
      },
    ]);

    const result = await workflowListTool.execute(
      { limit: 20 },
      { userId: "user-1", conversationId: "conv-1", workspaceId: "ws-1" },
    );

    expect(result.total).toBe(1);
    expect(result.workflows[0]).toEqual({
      id: "wf-1",
      name: "Lead Intake",
      description: "Qualify leads",
      status: "published",
      triggerType: "webhook",
      version: 2,
      nodeCount: 3,
    });
  });
});
