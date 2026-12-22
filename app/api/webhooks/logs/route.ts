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
    const workflowId = searchParams.get("workflowId")?.trim() || undefined;
    const statusParam = searchParams.get("status")?.trim() || "all";
    const page = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);
    const pageSize = Math.min(
      50,
      Math.max(1, Number(searchParams.get("pageSize") ?? 15) || 15),
    );

    const where = {
      user_id: userId,
      ...(workflowId ? { workflow_id: workflowId } : {}),
      ...(statusParam === "success"
        ? { status_code: { gte: 200, lt: 300 } }
        : statusParam === "error"
          ? { status_code: { gte: 400 } }
          : {}),
    };

    const [total, rows] = await Promise.all([
      prisma.webhook_logs.count({ where }),
      prisma.webhook_logs.findMany({
        where,
        orderBy: { created_at: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          workflows: { select: { name: true } },
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      logs: rows.map((row) => ({
        id: row.id,
        workflowId: row.workflow_id,
        workflowName: row.workflows?.name ?? row.workflow_id,
        statusCode: row.status_code,
        requestHeaders: row.request_headers,
        requestBody: row.request_body,
        responseBody: row.response_body,
        executionId: row.execution_id,
        durationMs: row.duration_ms,
        ipAddress: row.ip_address,
        createdAt: row.created_at.toISOString(),
      })),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    });
  } catch (error) {
    console.error("Failed to list webhook logs:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load webhook logs." },
      { status: 500 },
    );
  }
}
