import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentUser } from "@/lib/security/auth";
import { hashPassword, verifyPassword } from "@/lib/security/password";
import { withUser } from "@/lib/security/with-user";
import { extractRequestIp, recordAuditLog } from "@/modules/audit/audit.service";

const UpdateProfileSchema = z.object({
  fullName: z.string().trim().min(1, "Full name is required.").max(120).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6, "New password must be at least 6 characters.").optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  return NextResponse.json({
    success: true,
    profile: {
      id: user.id,
      email: user.email,
      fullName: user.profiles?.full_name ?? "",
    },
  });
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = UpdateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message ?? "Invalid profile data.",
        },
        { status: 400 },
      );
    }

    await withUser(user.id, async (tx) => {
      if (parsed.data.fullName !== undefined) {
        await tx.profiles.updateMany({
          where: { id: user.id },
          data: {
            full_name: parsed.data.fullName,
            updated_at: new Date(),
          },
        });
      }

      if (parsed.data.newPassword) {
        if (!parsed.data.currentPassword) {
          throw new Error("CURRENT_PASSWORD_REQUIRED");
        }
        const record = await tx.users.findUnique({
          where: { id: user.id },
          select: { password_hash: true },
        });
        if (
          !record ||
          !(await verifyPassword(
            parsed.data.currentPassword,
            record.password_hash,
          ))
        ) {
          throw new Error("INVALID_CURRENT_PASSWORD");
        }

        const newHash = await hashPassword(parsed.data.newPassword);
        await tx.users.update({
          where: { id: user.id },
          data: { password_hash: newHash, updated_at: new Date() },
        });
      }
    });

    await recordAuditLog({
      userId: user.id,
      actorEmail: user.email,
      action: "profile.update",
      resourceType: "user",
      resourceId: user.id,
      details: {
        updatedName: Boolean(parsed.data.fullName),
        changedPassword: Boolean(parsed.data.newPassword),
      },
      ipAddress: extractRequestIp(request),
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Error && error.message === "CURRENT_PASSWORD_REQUIRED") {
      return NextResponse.json(
        { success: false, error: "Current password is required." },
        { status: 400 },
      );
    }
    if (error instanceof Error && error.message === "INVALID_CURRENT_PASSWORD") {
      return NextResponse.json(
        { success: false, error: "Current password is incorrect." },
        { status: 400 },
      );
    }
    console.error("Failed to update profile:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update profile." },
      { status: 500 },
    );
  }
}
