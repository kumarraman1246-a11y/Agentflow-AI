import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/database/prisma";
import { verifySession } from "@/lib/security/session";
import { withUser } from "@/lib/security/with-user";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ personaId: string }> },
) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { personaId } = await context.params;
    const persona = await prisma.agent_personas.findUnique({
      where: { id: personaId },
      select: { id: true, workspace_id: true },
    });

    if (!persona) {
      return NextResponse.json(
        { success: false, error: "Persona not found." },
        { status: 404 },
      );
    }

    const member = await withUser(userId, async (tx) =>
      tx.workspace_members.findFirst({
        where: { workspace_id: persona.workspace_id, user_id: userId },
        select: { id: true },
      }),
    );

    if (!member) {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 },
      );
    }

    await prisma.agent_personas.delete({ where: { id: persona.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete persona:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete persona." },
      { status: 500 },
    );
  }
}
