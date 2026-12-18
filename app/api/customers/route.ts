import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { verifySession } from "@/lib/security/session";
import { withUser } from "@/lib/security/with-user";

const CreateCustomerBodySchema = z.object({
  workspaceId: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Customer name is required.").max(150),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .max(255)
    .optional()
    .or(z.literal("")),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
  company: z.string().trim().max(150).optional().or(z.literal("")),
  notes: z.string().trim().max(5000).optional().or(z.literal("")),
});

async function resolveUserWorkspaceId(
  userId: string,
  requestedWorkspaceId?: string | null,
): Promise<string | null> {
  return withUser(userId, async (tx) => {
    if (requestedWorkspaceId) {
      const member = await tx.workspace_members.findFirst({
        where: {
          workspace_id: requestedWorkspaceId,
          user_id: userId,
        },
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
    const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
    const limit =
      Number.isFinite(rawLimit) && rawLimit >= 1
        ? Math.min(Math.floor(rawLimit), 500)
        : 10;
    const search = request.nextUrl.searchParams.get("search")?.trim() ?? "";

    const where = {
      workspace_id: workspaceId,
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { email: { contains: search, mode: "insensitive" as const } },
              { company: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const { customers, total } = await withUser(userId, async (tx) => {
      const [rows, count] = await Promise.all([
        tx.customers.findMany({
          where,
          orderBy: { created_at: "desc" },
          skip: (page - 1) * limit,
          take: limit,
          select: {
            id: true,
            workspace_id: true,
            name: true,
            email: true,
            phone: true,
            company: true,
            notes: true,
            created_at: true,
          },
        }),
        tx.customers.count({ where }),
      ]);
      return { customers: rows, total: count };
    });

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return NextResponse.json({
      success: true,
      workspaceId,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
      customers: customers.map((c) => ({
        id: c.id,
        workspaceId: c.workspace_id,
        name: c.name,
        email: c.email,
        phone: c.phone,
        company: c.company,
        notes: c.notes,
        createdAt: c.created_at,
      })),
    });
  } catch (error) {
    console.error("Failed to list customers:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load customers." },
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

    const body = await request.json().catch(() => null);
    const parsed = CreateCustomerBodySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message ?? "Invalid customer data.",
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
        {
          success: false,
          error: "Create or join a workspace before adding customers.",
        },
        { status: 400 },
      );
    }

    const customer = await withUser(userId, async (tx) => {
      return tx.customers.create({
        data: {
          workspace_id: workspaceId,
          created_by: userId,
          name: parsed.data.name,
          email: parsed.data.email || null,
          phone: parsed.data.phone || null,
          company: parsed.data.company || null,
          notes: parsed.data.notes || null,
        },
        select: {
          id: true,
          workspace_id: true,
          name: true,
          email: true,
          phone: true,
          company: true,
          notes: true,
          created_at: true,
        },
      });
    });

    return NextResponse.json(
      {
        success: true,
        customer: {
          id: customer.id,
          workspaceId: customer.workspace_id,
          name: customer.name,
          email: customer.email,
          phone: customer.phone,
          company: customer.company,
          notes: customer.notes,
          createdAt: customer.created_at,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Failed to create customer:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create customer." },
      { status: 500 },
    );
  }
}
