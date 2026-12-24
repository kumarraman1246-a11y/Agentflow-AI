import { beforeEach, describe, expect, it, vi } from "vitest";

const mockVerifySession = vi.fn();
const mockGenerateWorkflowFromPrompt = vi.fn();

vi.mock("@/lib/security/session", () => ({
  verifySession: () => mockVerifySession(),
}));

vi.mock("@/modules/workflows/ai/workflow-generator.service", () => ({
  generateWorkflowFromPrompt: (...args: unknown[]) =>
    mockGenerateWorkflowFromPrompt(...args),
}));

import { POST } from "./route";

describe("POST /api/workflows/generate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    mockVerifySession.mockResolvedValueOnce(null);

    const res = await POST(
      new Request("http://localhost/api/workflows/generate", {
        method: "POST",
        body: JSON.stringify({ prompt: "Send a daily summary" }),
      }),
    );

    expect(res.status).toBe(401);
  });

  it("returns 400 when prompt is missing or too short", async () => {
    mockVerifySession.mockResolvedValueOnce("user-1");

    const res = await POST(
      new Request("http://localhost/api/workflows/generate", {
        method: "POST",
        body: JSON.stringify({ prompt: "hi" }),
      }),
    );

    expect(res.status).toBe(400);
  });

  it("returns 200 with generated workflow when valid", async () => {
    mockVerifySession.mockResolvedValueOnce("user-1");
    mockGenerateWorkflowFromPrompt.mockResolvedValueOnce({
      workflow: { id: "wf-1", name: "Test", version: 1, status: "draft", settings: {}, nodes: [], edges: [] },
      recommendedTrigger: "manual",
    });

    const res = await POST(
      new Request("http://localhost/api/workflows/generate", {
        method: "POST",
        body: JSON.stringify({ prompt: "Summarize leads and notify Slack" }),
      }),
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as { success: boolean; workflow: { id: string } };
    expect(json.success).toBe(true);
    expect(json.workflow.id).toBe("wf-1");
  });
});
