import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/database/prisma";
import { verifySession } from "@/lib/security/session";
import { withUser } from "@/lib/security/with-user";

const CreatePersonaSchema = z.object({
  workspaceId: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Persona name is required.").max(120),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  systemPrompt: z
    .string()
    .trim()
    .min(1, "System instructions are required.")
    .max(5000),
  allowedTools: z.array(z.string()).default([]),
  defaultModel: z.string().trim().max(100).optional().or(z.literal("")),
});

async function resolveWorkspaceId(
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

    const workspaceId = await resolveWorkspaceId(
      userId,
      request.nextUrl.searchParams.get("workspaceId"),
    );
    if (!workspaceId) {
      return NextResponse.json({ success: true, personas: [] });
    }

    const rows = await prisma.agent_personas.findMany({
      where: { workspace_id: workspaceId },
      orderBy: { created_at: "desc" },
    });

    return NextResponse.json({
      success: true,
      personas: rows.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        systemPrompt: p.system_prompt,
        allowedTools: p.allowed_tools,
        defaultModel: p.default_model,
        createdAt: p.created_at.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Failed to list agent personas:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load agent personas." },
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
    const parsed = CreatePersonaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message ?? "Invalid persona payload.",
        },
        { status: 400 },
      );
    }

    const workspaceId = await resolveWorkspaceId(
      userId,
      parsed.data.workspaceId,
    );
    if (!workspaceId) {
      return NextResponse.json(
        { success: false, error: "No authorized workspace found." },
        { status: 404 },
      );
    }

    const created = await prisma.agent_personas.create({
      data: {
        workspace_id: workspaceId,
        created_by: userId,
        name: parsed.data.name,
        description: parsed.data.description || null,
        system_prompt: parsed.data.systemPrompt,
        allowed_tools: parsed.data.allowedTools,
        default_model: parsed.data.defaultModel || null,
      },
    });

    return NextResponse.json(
      {
        success: true,
        persona: {
          id: created.id,
          name: created.name,
          description: created.description,
          systemPrompt: created.system_prompt,
          allowedTools: created.allowed_tools,
          defaultModel: created.default_model,
          createdAt: created.created_at.toISOString(),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Failed to create agent persona:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create persona." },
      { status: 500 },
    );
  }
}
