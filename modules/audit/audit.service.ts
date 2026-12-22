import { prisma } from "@/lib/database/prisma";

export interface RecordAuditLogInput {
  userId: string;
  workspaceId?: string | null;
  actorEmail?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  details?: Record<string, unknown> | null;
  ipAddress?: string | null;
}

/**
 * Records a security/operational audit event without failing the caller's request.
 */
export async function recordAuditLog(input: RecordAuditLogInput): Promise<void> {
  try {
    let actorEmail = input.actorEmail ?? null;
    if (!actorEmail) {
      const user = await prisma.users.findUnique({
        where: { id: input.userId },
        select: { email: true },
      });
      actorEmail = user?.email ?? null;
    }

    await prisma.audit_logs.create({
      data: {
        user_id: input.userId,
        workspace_id: input.workspaceId ?? null,
        actor_email: actorEmail,
        action: input.action,
        resource_type: input.resourceType,
        resource_id: input.resourceId ?? null,
        details: (input.details ?? undefined) as object | undefined,
        ip_address: input.ipAddress ?? null,
      },
    });
  } catch (error) {
    console.error("Failed to record audit log:", error);
  }
}

export function extractRequestIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || null;
  }
  return request.headers.get("x-real-ip")?.trim() || null;
}
