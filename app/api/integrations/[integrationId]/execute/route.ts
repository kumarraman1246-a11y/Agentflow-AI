import { NextResponse } from "next/server";
import { z } from "zod";

import { verifySession } from "@/lib/security/session";
import { getIntegrationById } from "@/modules/integrations/core/integration.repository";
import { resolveValidCredentials } from "@/modules/integrations/core/oauth.service";
import { executeCustomRestRequest } from "@/modules/integrations/custom-rest/custom-rest.connector";
import { IntegrationError } from "@/modules/integrations/core/integration.errors";

interface RouteContext {
  params: Promise<{ integrationId: string }>;
}

const ExecuteSchema = z.object({
  method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]),
  path: z.string().min(1),
  body: z.unknown().optional(),
});

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { integrationId } = await params;
    const integration = await getIntegrationById(integrationId, userId);
    if (!integration || integration.provider !== "custom_rest") {
      return NextResponse.json(
        { success: false, error: "Custom REST integration not found." },
        { status: 404 },
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = ExecuteSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message ?? "Invalid request payload.",
        },
        { status: 400 },
      );
    }

    const credentials = await resolveValidCredentials(integration, userId);
    const result = await executeCustomRestRequest(
      {
        userId,
        integrationId: integration.id,
        provider: integration.provider,
        mode: integration.mode,
        config: integration.config,
        credentials,
      },
      parsed.data,
    );

    return NextResponse.json({ success: true, result });
  } catch (error) {
    const message =
      error instanceof IntegrationError || error instanceof Error
        ? error.message
        : "Custom REST execution failed.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
