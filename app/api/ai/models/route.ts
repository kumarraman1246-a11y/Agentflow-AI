import { NextResponse } from "next/server";

import { verifySession } from "@/lib/security/session";
import { aiModelCatalog } from "@/modules/ai/config/ai.config";
import { isGroqConfigured } from "@/modules/ai/providers/groq.provider";

export async function GET() {
  const userId = await verifySession();
  if (!userId) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  const geminiReady = Boolean(process.env.GEMINI_API_KEY?.trim());
  const groqReady = isGroqConfigured();

  const models = aiModelCatalog.map((preset) => ({
    ...preset,
    available: preset.provider === "gemini" ? geminiReady : groqReady,
  }));

  return NextResponse.json({ success: true, models });
}
