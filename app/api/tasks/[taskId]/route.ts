import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { verifySession } from "@/lib/security/session";
import { withUser } from "@/lib/security/with-user";

const UpdateTaskBodySchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  status: z
    .enum(["pending", "in_progress", "completed", "cancelled"])
    .optional(),
  dueAt: z.string().nullable().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ taskId: string }> },
) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { taskId } = await context.params;
    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = UpdateTaskBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message ?? "Invalid task update.",
        },
        { status: 400 },
      );
    }

    let parsedDueAt: Date | null | undefined;
    if (parsed.data.dueAt !== undefined) {
      if (parsed.data.dueAt === null || parsed.data.dueAt === "") {
        parsedDueAt = null;
      } else {
        const d = new Date(parsed.data.dueAt);
        if (Number.isNaN(d.getTime())) {
          return NextResponse.json(
            { success: false, error: "Invalid due date." },
            { status: 400 },
          );
        }
        parsedDueAt = d;
      }
    }

    const updated = await withUser(userId, async (tx) => {
      const existing = await tx.tasks.findFirst({
        where: {
          id: taskId,
          workspaces: {
            workspace_members: { some: { user_id: userId } },
          },
        },
        select: { id: true },
      });

      if (!existing) return null;

      return tx.tasks.update({
        where: { id: existing.id },
        data: {
          ...(parsed.data.title !== undefined
            ? { title: parsed.data.title }
            : {}),
          ...(parsed.data.description !== undefined
            ? { description: parsed.data.description }
            : {}),
          ...(parsed.data.priority !== undefined
            ? { priority: parsed.data.priority }
            : {}),
          ...(parsed.data.status !== undefined
            ? { status: parsed.data.status }
            : {}),
          ...(parsedDueAt !== undefined ? { due_at: parsedDueAt } : {}),
          updated_at: new Date(),
        },
        select: {
          id: true,
          title: true,
          description: true,
          priority: true,
          status: true,
          customer_id: true,
          due_at: true,
          created_at: true,
          updated_at: true,
          customers: { select: { id: true, name: true, company: true } },
        },
      });
    });

    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Task not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      task: {
        id: updated.id,
        title: updated.title,
        description: updated.description,
        priority: updated.priority,
        status: updated.status,
        customerId: updated.customer_id,
        customerName: updated.customers?.name ?? null,
        customerCompany: updated.customers?.company ?? null,
        dueAt: updated.due_at ? updated.due_at.toISOString() : null,
        createdAt: updated.created_at.toISOString(),
        updatedAt: updated.updated_at.toISOString(),
      },
    });
  } catch (error) {
    console.error("Failed to update task:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update task." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ taskId: string }> },
) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { taskId } = await context.params;

    const deleted = await withUser(userId, async (tx) => {
      const existing = await tx.tasks.findFirst({
        where: {
          id: taskId,
          workspaces: {
            workspace_members: { some: { user_id: userId } },
          },
        },
        select: { id: true },
      });
      if (!existing) return false;
      await tx.tasks.delete({ where: { id: existing.id } });
      return true;
    });

    if (!deleted) {
      return NextResponse.json(
        { success: false, error: "Task not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete task:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete task." },
      { status: 500 },
    );
  }
}

