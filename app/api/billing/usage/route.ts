import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/database/prisma";
import { verifySession } from "@/lib/security/session";
import { withUser } from "@/lib/security/with-user";
import { extractRequestIp, recordAuditLog } from "@/modules/audit/audit.service";
import { getPlanDefinition } from "@/modules/billing/plans";

const UpdatePlanSchema = z.object({
  workspaceId: z.string().uuid(),
  plan: z.enum(["free", "pro", "enterprise"]),
});

async function resolveWorkspace(userId: string, requestedId?: string | null) {
  return withUser(userId, async (tx) => {
    const member = await tx.workspace_members.findFirst({
      where: requestedId
        ? { workspace_id: requestedId, user_id: userId }
        : { user_id: userId },
      orderBy: { joined_at: "asc" },
      include: {
        workspaces: {
          select: { id: true, name: true, plan: true },
        },
      },
    });
    return member
      ? {
          id: member.workspaces.id,
          name: member.workspaces.name,
          plan: member.workspaces.plan,
          role: member.role,
        }
      : null;
  });
}

export async function GET(request: NextRequest) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const workspace = await resolveWorkspace(
      userId,
      request.nextUrl.searchParams.get("workspaceId"),
    );

    if (!workspace) {
      return NextResponse.json(
        { success: false, error: "Workspace not found." },
        { status: 404 },
      );
    }

    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

    const [tokenAgg, modelBreakdown, workflowRunsCount, docAgg] =
      await Promise.all([
        prisma.model_usage_logs.aggregate({
          where: {
            user_id: userId,
            created_at: { gte: monthStart },
          },
          _sum: {
            total_tokens: true,
            prompt_tokens: true,
            completion_tokens: true,
          },
          _count: { id: true },
        }),
        prisma.model_usage_logs.groupBy({
          by: ["provider", "model"],
          where: {
            user_id: userId,
            created_at: { gte: monthStart },
          },
          _sum: { total_tokens: true },
          _count: { id: true },
          orderBy: { _sum: { total_tokens: "desc" } },
          take: 6,
        }),
        prisma.workflow_executions.count({
          where: {
            user_id: userId,
            created_at: { gte: monthStart },
          },
        }),
        prisma.documents.aggregate({
          where: { workspace_id: workspace.id },
          _sum: { file_size: true },
          _count: { id: true },
        }),
      ]);

    const planDef = getPlanDefinition(workspace.plan);
    const storageBytes = docAgg._sum.file_size ?? 0;

    return NextResponse.json({
      success: true,
      workspace: {
        id: workspace.id,
        name: workspace.name,
        role: workspace.role,
        plan: planDef.id,
      },
      periodStart: monthStart.toISOString(),
      usage: {
        monthlyTokens: tokenAgg._sum.total_tokens ?? 0,
        promptTokens: tokenAgg._sum.prompt_tokens ?? 0,
        completionTokens: tokenAgg._sum.completion_tokens ?? 0,
        aiRequests: tokenAgg._count.id,
        monthlyWorkflowRuns: workflowRunsCount,
        storageBytes,
        documentCount: docAgg._count.id,
      },
      limits: planDef.limits,
      modelBreakdown: modelBreakdown.map((m) => ({
        provider: m.provider,
        model: m.model,
        totalTokens: m._sum.total_tokens ?? 0,
        requests: m._count.id,
      })),
    });
  } catch (error) {
    console.error("Failed to fetch billing usage:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load usage metrics." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = UpdatePlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid plan update request." },
        { status: 400 },
      );
    }

    const workspace = await resolveWorkspace(userId, parsed.data.workspaceId);
    if (!workspace || (workspace.role !== "owner" && workspace.role !== "admin")) {
      return NextResponse.json(
        {
          success: false,
          error: "Only workspace owners or admins can change plans.",
        },
        { status: 403 },
      );
    }

    await prisma.workspaces.update({
      where: { id: workspace.id },
      data: { plan: parsed.data.plan, updated_at: new Date() },
    });

    await recordAuditLog({
      userId,
      workspaceId: workspace.id,
      action: "workspace.plan_update",
      resourceType: "workspace",
      resourceId: workspace.id,
      details: { previousPlan: workspace.plan, newPlan: parsed.data.plan },
      ipAddress: extractRequestIp(request),
    });

    return NextResponse.json({
      success: true,
      plan: parsed.data.plan,
    });
  } catch (error) {
    console.error("Failed to update workspace plan:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update workspace plan." },
      { status: 500 },
    );
  }
}
