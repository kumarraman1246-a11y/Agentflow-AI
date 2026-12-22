import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/database/prisma";
import { verifySession } from "@/lib/security/session";
import { withUser } from "@/lib/security/with-user";
import { extractRequestIp, recordAuditLog } from "@/modules/audit/audit.service";

interface RouteContext {
  params: Promise<{ workspaceId: string }>;
}

const CreateApiKeySchema = z.object({
  name: z.string().trim().min(1, "Key name is required.").max(120),
  scopes: z
    .array(z.enum(["workflows:execute", "workflows:read"]))
    .min(1)
    .default(["workflows:execute"]),
  expiresInDays: z.number().int().min(1).max(365).optional().nullable(),
});

async function assertWorkspaceAccess(
  userId: string,
  workspaceId: string,
  requireAdmin = false,
): Promise<boolean> {
  return withUser(userId, async (tx) => {
    const member = await tx.workspace_members.findFirst({
      where: { workspace_id: workspaceId, user_id: userId },
      select: { role: true },
    });
    if (!member) return false;
    if (requireAdmin) {
      return member.role === "owner" || member.role === "admin";
    }
    return true;
  });
}

export async function GET(_request: NextRequest, { params }: RouteContext) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { workspaceId } = await params;
    const allowed = await assertWorkspaceAccess(userId, workspaceId);
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 },
      );
    }

    const rows = await prisma.api_keys.findMany({
      where: { workspace_id: workspaceId },
      orderBy: { created_at: "desc" },
      select: {
        id: true,
        name: true,
        key_prefix: true,
        scopes: true,
        last_used_at: true,
        expires_at: true,
        revoked_at: true,
        created_at: true,
      },
    });

    return NextResponse.json({
      success: true,
      apiKeys: rows.map((k) => ({
        id: k.id,
        name: k.name,
        keyPrefix: k.key_prefix,
        scopes: k.scopes,
        lastUsedAt: k.last_used_at?.toISOString() ?? null,
        expiresAt: k.expires_at?.toISOString() ?? null,
        revokedAt: k.revoked_at?.toISOString() ?? null,
        createdAt: k.created_at.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Failed to list API keys:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load API keys." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { workspaceId } = await params;
    const allowed = await assertWorkspaceAccess(userId, workspaceId, true);
    if (!allowed) {
      return NextResponse.json(
        {
          success: false,
          error: "Only workspace owners or admins can create API keys.",
        },
        { status: 403 },
      );
    }

    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = CreateApiKeySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message ?? "Invalid API key payload.",
        },
        { status: 400 },
      );
    }

    const rawSecret = `af_live_${randomBytes(24).toString("hex")}`;
    const keyPrefix = rawSecret.slice(0, 16);
    const keyHash = createHash("sha256").update(rawSecret).digest("hex");
    const expiresAt = parsed.data.expiresInDays
      ? new Date(Date.now() + parsed.data.expiresInDays * 24 * 60 * 60 * 1000)
      : null;

    const created = await prisma.api_keys.create({
      data: {
        workspace_id: workspaceId,
        user_id: userId,
        name: parsed.data.name,
        key_prefix: keyPrefix,
        key_hash: keyHash,
        scopes: parsed.data.scopes,
        expires_at: expiresAt,
      },
    });

    await recordAuditLog({
      userId,
      workspaceId,
      action: "api_key.create",
      resourceType: "api_key",
      resourceId: created.id,
      details: { name: created.name, scopes: created.scopes, keyPrefix },
      ipAddress: extractRequestIp(request),
    });

    return NextResponse.json(
      {
        success: true,
        plaintextKey: rawSecret,
        apiKey: {
          id: created.id,
          name: created.name,
          keyPrefix: created.key_prefix,
          scopes: created.scopes,
          lastUsedAt: null,
          expiresAt: created.expires_at?.toISOString() ?? null,
          revokedAt: null,
          createdAt: created.created_at.toISOString(),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Failed to create API key:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create API key." },
      { status: 500 },
    );
  }
}
