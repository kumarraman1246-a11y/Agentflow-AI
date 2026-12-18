import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockWithUser } = vi.hoisted(() => ({
  mockWithUser: vi.fn(),
}));

vi.mock("@/lib/security/with-user", () => ({
  withUser: mockWithUser,
}));

import { customerCreatorTool } from "./customer-creator.tool";

describe("customerCreatorTool", () => {
  const userId = "550e8400-e29b-41d4-a716-446655440000";
  const workspaceId = "550e8400-e29b-41d4-a716-446655440001";
  const conversationId = "550e8400-e29b-41d4-a716-446655440002";
  const customerId = "550e8400-e29b-41d4-a716-446655440003";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("declares expected metadata and permissions", () => {
    expect(customerCreatorTool.metadata).toMatchObject({
      name: "customer_creator",
      requiredPermissions: ["customers:create"],
      requiresApproval: false,
    });
  });

  it("creates a customer inside withUser", async () => {
    const createdAt = new Date("2026-12-15T10:00:00.000Z");
    const createMock = vi.fn().mockResolvedValue({
      id: customerId,
      workspace_id: workspaceId,
      name: "John Doe",
      email: "john@acme.com",
      phone: null,
      company: "Acme Corp",
      notes: null,
      created_at: createdAt,
    });

    mockWithUser.mockImplementation(
      async (_uid: string, fn: (tx: unknown) => Promise<unknown>) =>
        fn({ customers: { create: createMock } }),
    );

    const parsedInput = customerCreatorTool.inputSchema.parse({
      workspaceId,
      name: "John Doe",
      email: "john@acme.com",
      company: "Acme Corp",
    });

    const result = await customerCreatorTool.execute(parsedInput, {
      userId,
      conversationId,
    });

    expect(createMock).toHaveBeenCalledOnce();
    expect(result).toEqual({
      id: customerId,
      workspaceId,
      name: "John Doe",
      email: "john@acme.com",
      phone: null,
      company: "Acme Corp",
      notes: null,
      createdAt,
    });
  });
});
