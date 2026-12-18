import { NextResponse } from "next/server";
import { z } from "zod";

import { verifySession } from "@/lib/security/session";
import {
  deleteIntegration,
  saveEncryptedCredentials,
  updateIntegrationStatus,
} from "@/modules/integrations/core/integration.repository";

interface RouteContext {
  params: Promise<{ integrationId: string }>;
}

const UpdateIntegrationSchema = z.object({
  mode: z.enum(["mock", "live"]).optional(),
  status: z.enum(["connected", "disconnected"]).optional(),
  config: z.record(z.string(), z.unknown()).optional(),
  credentials: z
    .object({
      accessToken: z.string().optional(),
      apiKey: z.string().optional(),
      bearerToken: z.string().optional(),
      webhookUrl: z.string().url().optional(),
      basicUsername: z.string().optional(),
      basicPassword: z.string().optional(),
      customHeaders: z.record(z.string(), z.string()).optional(),
    })
    .optional(),
});

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { integrationId } = await params;
    const body = await request.json().catch(() => null);
    const parsed = UpdateIntegrationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid update payload" },
        { status: 400 },
      );
    }

    const { credentials, ...statusUpdates } = parsed.data;
    const updated = await updateIntegrationStatus(
      integrationId,
      userId,
      {
        ...statusUpdates,
        ...(credentials ? { status: "connected", lastError: null } : {}),
      },
    );

    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Integration not found" },
        { status: 404 },
      );
    }

    if (credentials) {
      await saveEncryptedCredentials(integrationId, userId, credentials);
    }

    return NextResponse.json({ success: true, integration: updated });
  } catch (error) {
    console.error("Failed to update integration:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update integration" },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { integrationId } = await params;
    const deleted = await deleteIntegration(integrationId, userId);

    if (!deleted) {
      return NextResponse.json(
        { success: false, error: "Integration not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete integration:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete integration" },
      { status: 500 },
    );
  }
}
