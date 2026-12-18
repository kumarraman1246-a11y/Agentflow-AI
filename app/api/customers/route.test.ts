import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockVerifySession, mockWithUser } = vi.hoisted(() => ({
  mockVerifySession: vi.fn(),
  mockWithUser: vi.fn(),
}));

vi.mock("@/lib/security/session", () => ({
  verifySession: mockVerifySession,
}));

vi.mock("@/lib/security/with-user", () => ({
  withUser: mockWithUser,
}));

import { GET, POST } from "./route";

describe("/api/customers", () => {
  const userId = "550e8400-e29b-41d4-a716-446655440000";
  const workspaceId = "550e8400-e29b-41d4-a716-446655440001";
  const customerId = "550e8400-e29b-41d4-a716-446655440002";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthenticated GET requests", async () => {
    mockVerifySession.mockResolvedValue(null);
    const res = await GET(new NextRequest("http://localhost:3000/api/customers"));
    expect(res.status).toBe(401);
  });

  it("lists customers for the user workspace", async () => {
    mockVerifySession.mockResolvedValue(userId);
    const createdAt = new Date("2026-12-15T10:00:00.000Z");

    mockWithUser.mockImplementation(
      async (_uid: string, fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          workspace_members: {
            findFirst: vi.fn().mockResolvedValue({ workspace_id: workspaceId }),
          },
          customers: {
            findMany: vi.fn().mockResolvedValue([
              {
                id: customerId,
                workspace_id: workspaceId,
                name: "John Doe",
                email: "john@acme.com",
                phone: null,
                company: "Acme Corp",
                notes: null,
                created_at: createdAt,
              },
            ]),
            count: vi.fn().mockResolvedValue(1),
          },
        }),
    );

    const res = await GET(new NextRequest("http://localhost:3000/api/customers"));
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      success: boolean;
      customers: Array<{ name: string }>;
    };
    expect(json.success).toBe(true);
    expect(json.customers[0].name).toBe("John Doe");
  });

  it("creates a customer via POST", async () => {
    mockVerifySession.mockResolvedValue(userId);
    const createdAt = new Date("2026-12-15T10:00:00.000Z");

    mockWithUser.mockImplementation(
      async (_uid: string, fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          workspace_members: {
            findFirst: vi.fn().mockResolvedValue({ workspace_id: workspaceId }),
          },
          customers: {
            create: vi.fn().mockResolvedValue({
              id: customerId,
              workspace_id: workspaceId,
              name: "John Doe",
              email: "john@acme.com",
              phone: null,
              company: "Acme Corp",
              notes: null,
              created_at: createdAt,
            }),
          },
        }),
    );

    const req = new NextRequest("http://localhost:3000/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "John Doe",
        email: "john@acme.com",
        company: "Acme Corp",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(201);
    const json = (await res.json()) as {
      success: boolean;
      customer: { name: string };
    };
    expect(json.success).toBe(true);
    expect(json.customer.name).toBe("John Doe");
  });
});
