import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { verifySession } from "@/lib/security/session";
import { withUser } from "@/lib/security/with-user";
import { parseCustomerCsv } from "@/modules/customers/services/customer-csv.service";

const ImportBodySchema = z.object({
  csv: z.string().min(1, "CSV content is required.").max(500_000),
});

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
    const parsed = ImportBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message ?? "Invalid CSV payload.",
        },
        { status: 400 },
      );
    }

    const rows = parseCustomerCsv(parsed.data.csv).slice(0, 200);

    const createdCount = await withUser(userId, async (tx) => {
      const member = await tx.workspace_members.findFirst({
        where: { user_id: userId },
        orderBy: { joined_at: "asc" },
        select: { workspace_id: true },
      });

      if (!member) {
        throw new Error("No workspace membership found for user.");
      }

      const result = await tx.customers.createMany({
        data: rows.map((row) => ({
          workspace_id: member.workspace_id,
          created_by: userId,
          name: row.name,
          email: row.email ?? null,
          phone: row.phone ?? null,
          company: row.company ?? null,
          notes: row.notes ?? null,
        })),
      });

      return result.count;
    });

    return NextResponse.json(
      { success: true, importedCount: createdCount },
      { status: 201 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to import CSV.",
      },
      { status: 400 },
    );
  }
}
