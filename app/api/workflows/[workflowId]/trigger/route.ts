import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

import { verifySession } from "@/lib/security/session";
import {
  getWorkflowDefinition,
  getWorkflowTriggerConfig,
  updateWorkflowTriggerConfig,
} from "@/modules/workflows/persistence/workflow.repository";
import {
  isValidCronExpression,
  syncWorkflowCronSchedule,
} from "@/modules/workflows/queue/workflow-scheduler.service";

interface RouteContext {
  params: Promise<{ workflowId: string }>;
}

const UpdateTriggerSchema = z.object({
  triggerType: z.enum(["manual", "webhook", "cron"]),
  cronExpression: z.string().trim().max(100).nullable().optional(),
  rotateSecret: z.boolean().optional(),
});

export async function GET(_request: Request, { params }: RouteContext) {
  const userId = await verifySession();
  if (!userId) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  const { workflowId } = await params;
  const trigger = await getWorkflowTriggerConfig(workflowId, userId);

  if (!trigger) {
    return NextResponse.json(
      { success: false, error: "Workflow not found" },
      { status: 404 },
    );
  }

  return NextResponse.json({ success: true, trigger });
}

export async function PUT(request: Request, { params }: RouteContext) {
  const userId = await verifySession();
  if (!userId) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  const { workflowId } = await params;
  const body = await request.json().catch(() => null);
  const parsed = UpdateTriggerSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Invalid trigger config",
      },
      { status: 400 },
    );
  }

  const { triggerType, cronExpression, rotateSecret } = parsed.data;

  if (triggerType === "cron") {
    if (!cronExpression || !isValidCronExpression(cronExpression)) {
      return NextResponse.json(
        {
          success: false,
          error:
            "A valid 5-field cron expression is required (e.g. '0 9 * * *').",
        },
        { status: 400 },
      );
    }
  }

  const existing = await getWorkflowTriggerConfig(workflowId, userId);
  const workflow = await getWorkflowDefinition(workflowId, userId);

  if (!existing || !workflow) {
    return NextResponse.json(
      { success: false, error: "Workflow not found" },
      { status: 404 },
    );
  }

  const nextSecret =
    triggerType === "webhook"
      ? rotateSecret || !existing.webhookSecret
        ? randomBytes(24).toString("hex")
        : existing.webhookSecret
      : existing.webhookSecret;

  const updated = await updateWorkflowTriggerConfig(workflowId, userId, {
    triggerType,
    cronExpression: triggerType === "cron" ? cronExpression!.trim() : null,
    webhookSecret: nextSecret,
  });

  if (process.env.REDIS_URL?.trim()) {
    await syncWorkflowCronSchedule({
      workflowId,
      workflowVersion: workflow.version,
      userId,
      cronExpression: updated?.cronExpression ?? null,
      enabled: triggerType === "cron" && workflow.status === "published",
    });
  }

  return NextResponse.json({ success: true, trigger: updated });
}
