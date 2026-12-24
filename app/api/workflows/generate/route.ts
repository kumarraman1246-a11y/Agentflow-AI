import { NextResponse } from "next/server";
import { z } from "zod";
import { verifySession } from "@/lib/security/session";
import { generateWorkflowFromPrompt } from "@/modules/workflows/ai/workflow-generator.service";

const GenerateWorkflowRequestSchema = z.object({
  prompt: z.string().trim().min(3, "Describe the workflow you want to build.").max(4000),
  workflowId: z.string().trim().min(1).max(128).optional(),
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
    const parsed = GenerateWorkflowRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message ?? "Invalid request payload.",
        },
        { status: 400 },
      );
    }

    const generated = await generateWorkflowFromPrompt({
      prompt: parsed.data.prompt,
      workflowId: parsed.data.workflowId,
    });

    return NextResponse.json({
      success: true,
      ...generated,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to generate workflow.";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
