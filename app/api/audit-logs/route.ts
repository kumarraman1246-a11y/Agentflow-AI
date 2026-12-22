import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/database/prisma";
import { verifySession } from "@/lib/security/session";

export async function GET(request: NextRequest) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { searchParams } = request.nextUrl;
    const actionFilter = searchParams.get("action")?.trim() || undefined;
    const search = searchParams.get("search")?.trim() || undefined;
    const page = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);
    const pageSize = Math.min(
      50,
      Math.max(1, Number(searchParams.get("pageSize") ?? 20) || 20),
    );

    const where = {
      user_id: userId,
      ...(actionFilter && actionFilter !== "all"
        ? { action: { startsWith: actionFilter } }
        : {}),
      ...(search
        ? {
            OR: [
              { action: { contains: search, mode: "insensitive" as const } },
              {
                resource_type: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              {
                actor_email: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
            ],
          }
        : {}),
    };

    const [total, rows] = await Promise.all([
      prisma.audit_logs.count({ where }),
      prisma.audit_logs.findMany({
        where,
        orderBy: { created_at: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return NextResponse.json({
      success: true,
      logs: rows.map((r) => ({
        id: r.id,
        workspaceId: r.workspace_id,
        actorEmail: r.actor_email,
        action: r.action,
        resourceType: r.resource_type,
        resourceId: r.resource_id,
        details: r.details,
        ipAddress: r.ip_address,
        createdAt: r.created_at.toISOString(),
      })),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    });
  } catch (error) {
    console.error("Failed to list audit logs:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load audit logs." },
      { status: 500 },
    );
  }
}
