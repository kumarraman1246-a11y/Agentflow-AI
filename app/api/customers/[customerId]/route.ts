import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { verifySession } from "@/lib/security/session";
import { withUser } from "@/lib/security/with-user";

const UpdateCustomerBodySchema = z.object({
  name: z.string().trim().min(1, "Customer name is required.").max(150).optional(),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .max(255)
    .nullable()
    .optional()
    .or(z.literal("")),
  phone: z.string().trim().max(20).nullable().optional().or(z.literal("")),
  company: z.string().trim().max(150).nullable().optional().or(z.literal("")),
  notes: z.string().trim().max(5000).nullable().optional().or(z.literal("")),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ customerId: string }> },
) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { customerId } = await context.params;

    const result = await withUser(userId, async (tx) => {
      return tx.customers.findFirst({
        where: {
          id: customerId,
          workspaces: {
            workspace_members: { some: { user_id: userId } },
          },
        },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          company: true,
          notes: true,
          created_at: true,
          updated_at: true,
          tasks: {
            orderBy: { created_at: "desc" },
            take: 25,
            select: {
              id: true,
              title: true,
              status: true,
              priority: true,
              due_at: true,
              created_at: true,
            },
          },
        },
      });
    });

    if (!result) {
      return NextResponse.json(
        { success: false, error: "Customer not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      customer: {
        id: result.id,
        name: result.name,
        email: result.email,
        phone: result.phone,
        company: result.company,
        notes: result.notes,
        createdAt: result.created_at.toISOString(),
        updatedAt: result.updated_at.toISOString(),
        tasks: result.tasks.map((t) => ({
          id: t.id,
          title: t.title,
          status: t.status,
          priority: t.priority,
          dueAt: t.due_at ? t.due_at.toISOString() : null,
          createdAt: t.created_at.toISOString(),
        })),
      },
    });
  } catch (error) {
    console.error("Failed to fetch customer details:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load customer details." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ customerId: string }> },
) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { customerId } = await context.params;
    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = UpdateCustomerBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message ?? "Invalid customer update.",
        },
        { status: 400 },
      );
    }

    const updated = await withUser(userId, async (tx) => {
      const existing = await tx.customers.findFirst({
        where: {
          id: customerId,
          workspaces: {
            workspace_members: { some: { user_id: userId } },
          },
        },
        select: { id: true },
      });
      if (!existing) return null;

      return tx.customers.update({
        where: { id: existing.id },
        data: {
          ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
          ...(parsed.data.email !== undefined
            ? { email: parsed.data.email || null }
            : {}),
          ...(parsed.data.phone !== undefined
            ? { phone: parsed.data.phone || null }
            : {}),
          ...(parsed.data.company !== undefined
            ? { company: parsed.data.company || null }
            : {}),
          ...(parsed.data.notes !== undefined
            ? { notes: parsed.data.notes || null }
            : {}),
          updated_at: new Date(),
        },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          company: true,
          notes: true,
          created_at: true,
        },
      });
    });

    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Customer not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      customer: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        phone: updated.phone,
        company: updated.company,
        notes: updated.notes,
        createdAt: updated.created_at.toISOString(),
      },
    });
  } catch (error) {
    console.error("Failed to update customer:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update customer." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ customerId: string }> },
) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { customerId } = await context.params;

    const deleted = await withUser(userId, async (tx) => {
      const existing = await tx.customers.findFirst({
        where: {
          id: customerId,
          workspaces: {
            workspace_members: { some: { user_id: userId } },
          },
        },
        select: { id: true, workspace_id: true },
      });
      if (!existing) return false;

      await tx.tasks.updateMany({
        where: {
          customer_id: existing.id,
          workspace_id: existing.workspace_id,
        },
        data: { customer_id: null },
      });

      await tx.customers.delete({ where: { id: existing.id } });
      return true;
    });

    if (!deleted) {
      return NextResponse.json(
        { success: false, error: "Customer not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete customer:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete customer." },
      { status: 500 },
    );
  }
}
