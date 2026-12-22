import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { verifySession } from "@/lib/security/session";
import { withUser } from "@/lib/security/with-user";

const TaskStatusSchema = z.enum([
  "pending",
  "in_progress",
  "completed",
  "cancelled",
]);
const TaskPrioritySchema = z.enum(["low", "medium", "high"]);

const CreateTaskBodySchema = z.object({
  workspaceId: z.string().uuid().optional(),
  title: z.string().trim().min(1, "Task title is required.").max(200),
  description: z.string().trim().max(5000).optional().or(z.literal("")),
  priority: TaskPrioritySchema.default("medium"),
  status: TaskStatusSchema.default("pending"),
  customerId: z.string().uuid().optional().nullable().or(z.literal("")),
  dueAt: z.string().optional().nullable().or(z.literal("")),
});

async function resolveUserWorkspaceId(
  userId: string,
  requestedWorkspaceId?: string | null,
): Promise<string | null> {
  return withUser(userId, async (tx) => {
    if (requestedWorkspaceId) {
      const member = await tx.workspace_members.findFirst({
        where: { workspace_id: requestedWorkspaceId, user_id: userId },
        select: { workspace_id: true },
      });
      return member?.workspace_id ?? null;
    }

    const defaultMember = await tx.workspace_members.findFirst({
      where: { user_id: userId },
      orderBy: { joined_at: "asc" },
      select: { workspace_id: true },
    });
    return defaultMember?.workspace_id ?? null;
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

    const requestedWorkspaceId =
      request.nextUrl.searchParams.get("workspaceId");
    const workspaceId = await resolveUserWorkspaceId(
      userId,
      requestedWorkspaceId,
    );

    if (!workspaceId) {
      return NextResponse.json(
        { success: false, error: "No authorized workspace found." },
        { status: 404 },
      );
    }

    const rawPage = Number(request.nextUrl.searchParams.get("page") ?? "1");
    const rawLimit = Number(request.nextUrl.searchParams.get("limit") ?? "10");
    const page =
      Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
    const limit =
      Number.isFinite(rawLimit) && rawLimit >= 1
        ? Math.min(Math.floor(rawLimit), 100)
        : 10;

    const status = request.nextUrl.searchParams.get("status")?.trim() || undefined;
    const priority =
      request.nextUrl.searchParams.get("priority")?.trim() || undefined;
    const customerId =
      request.nextUrl.searchParams.get("customerId")?.trim() || undefined;
    const search = request.nextUrl.searchParams.get("search")?.trim() ?? "";

    const where = {
      workspace_id: workspaceId,
      ...(status && TaskStatusSchema.safeParse(status).success
        ? { status }
        : {}),
      ...(priority && TaskPrioritySchema.safeParse(priority).success
        ? { priority }
        : {}),
      ...(customerId ? { customer_id: customerId } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: "insensitive" as const } },
              {
                description: { contains: search, mode: "insensitive" as const },
              },
            ],
          }
        : {}),
    };

    const { total, rows } = await withUser(userId, async (tx) => {
      const [count, items] = await Promise.all([
        tx.tasks.count({ where }),
        tx.tasks.findMany({
          where,
          orderBy: { created_at: "desc" },
          skip: (page - 1) * limit,
          take: limit,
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
            customers: {
              select: { id: true, name: true, company: true },
            },
          },
        }),
      ]);
      return { total: count, rows: items };
    });

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return NextResponse.json({
      success: true,
      tasks: rows.map((t) => ({
        id: t.id,
        title: t.title,
        description: t.description,
        priority: t.priority,
        status: t.status,
        customerId: t.customer_id,
        customerName: t.customers?.name ?? null,
        customerCompany: t.customers?.company ?? null,
        dueAt: t.due_at ? t.due_at.toISOString() : null,
        createdAt: t.created_at.toISOString(),
        updatedAt: t.updated_at.toISOString(),
      })),
      pagination: { page, limit, total, totalPages },
    });
  } catch (error) {
    console.error("Failed to list tasks:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load tasks." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = CreateTaskBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message ?? "Invalid task payload.",
        },
        { status: 400 },
      );
    }

    const workspaceId = await resolveUserWorkspaceId(
      userId,
      parsed.data.workspaceId,
    );
    if (!workspaceId) {
      return NextResponse.json(
        { success: false, error: "No authorized workspace found." },
        { status: 404 },
      );
    }

    const customerId = parsed.data.customerId || null;
    const dueAt = parsed.data.dueAt ? new Date(parsed.data.dueAt) : null;
    if (dueAt && Number.isNaN(dueAt.getTime())) {
      return NextResponse.json(
        { success: false, error: "Invalid due date." },
        { status: 400 },
      );
    }

    const created = await withUser(userId, async (tx) => {
      if (customerId) {
        const customerExists = await tx.customers.findFirst({
          where: { id: customerId, workspace_id: workspaceId },
          select: { id: true },
        });
        if (!customerExists) {
          throw new Error("CUSTOMER_NOT_FOUND");
        }
      }

      return tx.tasks.create({
        data: {
          workspace_id: workspaceId,
          created_by: userId,
          customer_id: customerId,
          title: parsed.data.title,
          description: parsed.data.description || null,
          priority: parsed.data.priority,
          status: parsed.data.status,
          due_at: dueAt,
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
          customers: {
            select: { id: true, name: true, company: true },
          },
        },
      });
    });

    return NextResponse.json(
      {
        success: true,
        task: {
          id: created.id,
          title: created.title,
          description: created.description,
          priority: created.priority,
          status: created.status,
          customerId: created.customer_id,
          customerName: created.customers?.name ?? null,
          customerCompany: created.customers?.company ?? null,
          dueAt: created.due_at ? created.due_at.toISOString() : null,
          createdAt: created.created_at.toISOString(),
          updatedAt: created.updated_at.toISOString(),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof Error && error.message === "CUSTOMER_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "Selected customer not found in workspace." },
        { status: 404 },
      );
    }
    console.error("Failed to create task:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create task." },
      { status: 500 },
    );
  }
}

