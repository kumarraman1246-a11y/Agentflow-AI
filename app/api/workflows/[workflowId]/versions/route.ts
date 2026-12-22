import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/database/prisma";
import { verifySession } from "@/lib/security/session";
import type { WorkflowDefinition } from "@/modules/workflows/definitions/workflow.types";
import {
  getWorkflowDefinition,
  saveWorkflowDefinition,
} from "@/modules/workflows/persistence/workflow.repository";

const RestoreVersionSchema = z.object({
  versionId: z.string().uuid(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ workflowId: string }> },
) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { workflowId } = await context.params;
    const workflow = await getWorkflowDefinition(workflowId, userId);
    if (!workflow) {
      return NextResponse.json(
        { success: false, error: "Workflow not found" },
        { status: 404 },
      );
    }

    const versions = await prisma.workflow_versions.findMany({
      where: { workflow_id: workflowId },
      orderBy: { version: "desc" },
      take: 25,
      select: {
        id: true,
        version: true,
        name: true,
        created_at: true,
      },
    });

    return NextResponse.json({
      success: true,
      versions: versions.map((v) => ({
        id: v.id,
        version: v.version,
        name: v.name,
        createdAt: v.created_at.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Failed to list workflow versions:", error);
    return NextResponse.json(
      { success: false, error: "Failed to list workflow versions" },
      { status: 500 },
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ workflowId: string }> },
) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { workflowId } = await context.params;
    const current = await getWorkflowDefinition(workflowId, userId);
    if (!current) {
      return NextResponse.json(
        { success: false, error: "Workflow not found" },
        { status: 404 },
      );
    }

    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = RestoreVersionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid versionId" },
        { status: 400 },
      );
    }

    const snapshot = await prisma.workflow_versions.findFirst({
      where: { id: parsed.data.versionId, workflow_id: workflowId },
    });

    if (!snapshot) {
      return NextResponse.json(
        { success: false, error: "Version snapshot not found" },
        { status: 404 },
      );
    }

    const snapshotDef = snapshot.definition as unknown as WorkflowDefinition;
    const nextVersion = current.version + 1;
    const restoredDef: WorkflowDefinition = {
      ...snapshotDef,
      id: workflowId,
      version: nextVersion,
    };

    const saved = await saveWorkflowDefinition({
      userId,
      workflow: restoredDef,
    });

    await prisma.workflow_versions
      .upsert({
        where: {
          workflow_id_version: {
            workflow_id: workflowId,
            version: saved.version,
          },
        },
        update: {
          name: saved.name,
          definition: saved as unknown as object,
        },
        create: {
          workflow_id: workflowId,
          version: saved.version,
          name: saved.name,
          definition: saved as unknown as object,
          created_by: userId,
        },
      })
      .catch(() => {});

    return NextResponse.json({
      success: true,
      workflow: saved,
    });
  } catch (error) {
    console.error("Failed to restore workflow version:", error);
    return NextResponse.json(
      { success: false, error: "Failed to restore workflow version" },
      { status: 500 },
    );
  }
}
