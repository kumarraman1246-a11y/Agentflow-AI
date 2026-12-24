import { describe, expect, it } from "vitest";
import type { WorkflowDefinition } from "@/modules/workflows/definitions/workflow.types";
import { layoutWorkflowNodes } from "./auto-layout";

describe("layoutWorkflowNodes", () => {
  it("lays out sequential and branching nodes left-to-right without overlapping", () => {
    const workflow: WorkflowDefinition = {
      id: "wf-1",
      name: "Branching Test",
      version: 1,
      status: "draft",
      settings: {},
      nodes: [
        {
          id: "trigger-1",
          name: "Trigger",
          type: "trigger",
          config: { triggerType: "manual" },
        },
        {
          id: "cond-1",
          name: "Condition",
          type: "condition",
          config: {
            logic: "and",
            rules: [{ id: "r1", field: "trigger.score", operator: "greater_than", value: 5 }],
          },
        },
        {
          id: "action-true",
          name: "True Branch",
          type: "action",
          config: { toolName: "discord_send_message", arguments: { content: "High" } },
        },
        {
          id: "action-false",
          name: "False Branch",
          type: "action",
          config: { toolName: "slack_send_notification", arguments: { text: "Low" } },
        },
      ],
      edges: [
        { id: "e1", source: "trigger-1", target: "cond-1" },
        { id: "e2", source: "cond-1", target: "action-true", sourceHandle: "true" },
        { id: "e3", source: "cond-1", target: "action-false", sourceHandle: "false" },
      ],
    };

    const laidOut = layoutWorkflowNodes(workflow);
    const byId = new Map(laidOut.nodes.map((n) => [n.id, n.position!]));

    expect(byId.get("trigger-1")!.x).toBeLessThan(byId.get("cond-1")!.x);
    expect(byId.get("cond-1")!.x).toBeLessThan(byId.get("action-true")!.x);
    expect(byId.get("action-true")!.x).toBe(byId.get("action-false")!.x);
    expect(byId.get("action-true")!.y).not.toBe(byId.get("action-false")!.y);
  });
});
