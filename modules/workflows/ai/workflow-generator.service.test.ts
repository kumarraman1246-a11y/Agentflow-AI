import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGenerateAIResponse = vi.fn();

vi.mock("@/modules/ai/services/ai.service", () => ({
  generateAIResponse: (...args: unknown[]) => mockGenerateAIResponse(...args),
}));

import { generateWorkflowFromPrompt } from "./workflow-generator.service";

describe("generateWorkflowFromPrompt", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("generates, validates, and lays out a workflow from natural language", async () => {
    mockGenerateAIResponse.mockResolvedValueOnce({
      content: JSON.stringify({
        name: "Lead Qualifier",
        description: "Qualify incoming leads and notify Discord.",
        recommendedTrigger: "webhook",
        nodes: [
          {
            id: "trigger-1",
            name: "Webhook Trigger",
            type: "trigger",
            config: {
              triggerType: "webhook",
              webhookPath: "/api/webhooks/workflows/wf-test-1",
            },
          },
          {
            id: "ai-1",
            name: "Qualify Lead",
            type: "ai_agent",
            config: {
              instruction: "Summarize lead urgency.",
              streamResponse: false,
            },
          },
          {
            id: "action-1",
            name: "Discord Alert",
            type: "action",
            config: {
              toolName: "discord_send_message",
              arguments: { content: "{{ai-1.finalResponse}}" },
            },
          },
        ],
        edges: [
          { id: "e1", source: "trigger-1", target: "ai-1" },
          { id: "e2", source: "ai-1", target: "action-1" },
        ],
      }),
      model: "gemini-2.5-flash",
      provider: "gemini",
    });

    const result = await generateWorkflowFromPrompt({
      prompt: "Qualify webhook leads with AI and send to Discord",
      workflowId: "wf-test-1",
    });

    expect(result.workflow.id).toBe("wf-test-1");
    expect(result.workflow.nodes).toHaveLength(3);
    expect(result.workflow.nodes[0].position).toBeDefined();
    expect(result.workflow.nodes[1].position!.x).toBeGreaterThan(
      result.workflow.nodes[0].position!.x,
    );
    const actionNode = result.workflow.nodes[2];
    expect(actionNode.type).toBe("action");
    if (actionNode.type === "action") {
      expect(actionNode.config.arguments.content).toBe("{{nodes.ai-1.finalResponse}}");
    }
    expect(result.recommendedTrigger).toBe("webhook");
    expect(mockGenerateAIResponse).toHaveBeenCalledTimes(1);
  });

  it("performs one repair pass when the first generated graph has validation errors", async () => {
    mockGenerateAIResponse
      .mockResolvedValueOnce({
        content: JSON.stringify({
          name: "Broken Graph",
          recommendedTrigger: "manual",
          nodes: [
            {
              id: "ai-1",
              name: "Missing Trigger",
              type: "ai_agent",
              config: { instruction: "Hello", streamResponse: false },
            },
          ],
          edges: [],
        }),
        model: "gemini-2.5-flash",
        provider: "gemini",
      })
      .mockResolvedValueOnce({
        content: JSON.stringify({
          name: "Repaired Graph",
          recommendedTrigger: "cron",
          recommendedCron: "0 9 * * *",
          nodes: [
            {
              id: "trigger-1",
              name: "Manual Trigger",
              type: "trigger",
              config: { triggerType: "manual" },
            },
            {
              id: "ai-1",
              name: "Summarize",
              type: "ai_agent",
              config: { instruction: "Summarize daily items", streamResponse: false },
            },
          ],
          edges: [{ id: "e1", source: "trigger-1", target: "ai-1" }],
        }),
        model: "gemini-2.5-flash",
        provider: "gemini",
      });

    const result = await generateWorkflowFromPrompt({
      prompt: "Every day at 9am summarize items",
      workflowId: "wf-repair-1",
    });

    expect(mockGenerateAIResponse).toHaveBeenCalledTimes(2);
    expect(result.workflow.name).toBe("Repaired Graph");
    expect(result.recommendedTrigger).toBe("cron");
    expect(result.recommendedCron).toBe("0 9 * * *");
  });
});
