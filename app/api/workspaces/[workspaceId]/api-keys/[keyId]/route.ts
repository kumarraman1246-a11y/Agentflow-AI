import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/database/prisma";
import { verifySession } from "@/lib/security/session";
import { withUser } from "@/lib/security/with-user";
import { extractRequestIp, recordAuditLog } from "@/modules/audit/audit.service";

interface RouteContext {
  params: Promise<{ workspaceId: string; keyId: string }>;
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { workspaceId, keyId } = await params;

    const isAdmin = await withUser(userId, async (tx) => {
      const member = await tx.workspace_members.findFirst({
        where: { workspace_id: workspaceId, user_id: userId },
        select: { role: true },
      });
      return member?.role === "owner" || member?.role === "admin";
    });

    if (!isAdmin) {
      return NextResponse.json(
        {
          success: false,
          error: "Only workspace owners or admins can revoke API keys.",
        },
        { status: 403 },
      );
    }

    const existing = await prisma.api_keys.findFirst({
      where: { id: keyId, workspace_id: workspaceId },
      select: { id: true, name: true, revoked_at: true },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "API key not found." },
        { status: 404 },
      );
    }

    if (!existing.revoked_at) {
      await prisma.api_keys.update({
        where: { id: keyId },
        data: { revoked_at: new Date() },
      });

      await recordAuditLog({
        userId,
        workspaceId,
        action: "api_key.revoke",
        resourceType: "api_key",
        resourceId: keyId,
        details: { name: existing.name },
        ipAddress: extractRequestIp(request),
      });
    }

    return NextResponse.json({ success: true, revokedId: keyId });
  } catch (error) {
    console.error("Failed to revoke API key:", error);
    return NextResponse.json(
      { success: false, error: "Failed to revoke API key." },
      { status: 500 },
    );
  }
}
