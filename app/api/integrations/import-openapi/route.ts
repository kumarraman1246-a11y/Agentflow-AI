import { NextResponse } from "next/server";
import { z } from "zod";

import { verifySession } from "@/lib/security/session";
import { parseOpenApiSpec } from "@/modules/integrations/custom-rest/api-importer";
import { validateExternalRestUrl } from "@/modules/integrations/custom-rest/custom-rest.connector";
import { IntegrationError } from "@/modules/integrations/core/integration.errors";

const ImportOpenApiSchema = z.object({
  url: z.string().url("Valid OpenAPI/Swagger URL is required."),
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
    const parsed = ImportOpenApiSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message ?? "Invalid URL",
        },
        { status: 400 },
      );
    }

    const targetUrl = new URL(parsed.data.url);
    validateExternalRestUrl(targetUrl.origin, `${targetUrl.pathname}${targetUrl.search}`);

    const res = await fetch(targetUrl.toString(), {
      headers: { Accept: "application/json" },
    });

    if (!res.ok) {
      return NextResponse.json(
        {
          success: false,
          error: `Failed to fetch OpenAPI spec (${res.status}).`,
        },
        { status: 400 },
      );
    }

    const spec = (await res.json()) as unknown;
    const imported = parseOpenApiSpec(spec, targetUrl.origin);

    return NextResponse.json({ success: true, imported });
  } catch (error) {
    const message =
      error instanceof IntegrationError || error instanceof Error
        ? error.message
        : "Failed to import OpenAPI spec.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
