import { NextResponse } from "next/server";
import { z } from "zod";

import { verifySession } from "@/lib/security/session";
import { ingestUrlIntoKnowledgeBase } from "@/modules/knowledge-base/services/url-ingestion.service";

const IngestUrlSchema = z.object({
  workspaceId: z.string().uuid("Valid workspaceId is required."),
  url: z.string().url("Valid public HTTPS URL is required."),
});

export async function POST(request: Request) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = IngestUrlSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message ?? "Invalid request.",
        },
        { status: 400 },
      );
    }

    const document = await ingestUrlIntoKnowledgeBase({
      userId,
      workspaceId: parsed.data.workspaceId,
      url: parsed.data.url,
    });

    return NextResponse.json({ success: true, document }, { status: 201 });
  } catch (error) {
    console.error("URL ingestion failed:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to ingest URL.",
      },
      { status: 400 },
    );
  }
}
