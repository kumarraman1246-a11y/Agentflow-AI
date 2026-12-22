import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/database/prisma";
import { verifySession } from "@/lib/security/session";
import { withUser } from "@/lib/security/with-user";

const InviteMemberSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  role: z.enum(["admin", "member"]).default("member"),
});

const UpdateRoleSchema = z.object({
  memberId: z.string().uuid(),
  role: z.enum(["owner", "admin", "member"]),
});

const RemoveMemberSchema = z.object({
  memberId: z.string().uuid(),
});

async function getCallerMembership(userId: string, workspaceId: string) {
  return withUser(userId, async (tx) =>
    tx.workspace_members.findFirst({
      where: { workspace_id: workspaceId, user_id: userId },
      select: { id: true, role: true },
    }),
  );
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { workspaceId } = await context.params;
    const caller = await getCallerMembership(userId, workspaceId);
    if (!caller) {
      return NextResponse.json(
        { success: false, error: "Workspace access denied." },
        { status: 403 },
      );
    }

    const members = await prisma.workspace_members.findMany({
      where: { workspace_id: workspaceId },
      orderBy: { joined_at: "asc" },
      select: {
        id: true,
        user_id: true,
        role: true,
        joined_at: true,
        users: {
          select: {
            email: true,
            profiles: { select: { full_name: true } },
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      members: members.map((m) => ({
        id: m.id,
        userId: m.user_id,
        email: m.users.email,
        fullName: m.users.profiles?.full_name ?? null,
        role: m.role,
        joinedAt: m.joined_at.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Failed to list workspace members:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load workspace members." },
      { status: 500 },
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { workspaceId } = await context.params;
    const caller = await getCallerMembership(userId, workspaceId);
    if (!caller || (caller.role !== "owner" && caller.role !== "admin")) {
      return NextResponse.json(
        {
          success: false,
          error: "Only workspace owners or admins can add members.",
        },
        { status: 403 },
      );
    }

    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = InviteMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message ?? "Invalid member payload.",
        },
        { status: 400 },
      );
    }

    const targetUser = await prisma.users.findFirst({
      where: {
        email: { equals: parsed.data.email, mode: "insensitive" },
      },
      select: {
        id: true,
        email: true,
        profiles: { select: { full_name: true } },
      },
    });

    if (!targetUser) {
      return NextResponse.json(
        {
          success: false,
          error: "No registered user found with that email address.",
        },
        { status: 404 },
      );
    }

    const existing = await prisma.workspace_members.findFirst({
      where: { workspace_id: workspaceId, user_id: targetUser.id },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        {
          success: false,
          error: "User is already a member of this workspace.",
        },
        { status: 409 },
      );
    }

    const member = await prisma.workspace_members.create({
      data: {
        workspace_id: workspaceId,
        user_id: targetUser.id,
        role: parsed.data.role,
      },
      select: {
        id: true,
        user_id: true,
        role: true,
        joined_at: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        member: {
          id: member.id,
          userId: member.user_id,
          email: targetUser.email,
          fullName: targetUser.profiles?.full_name ?? null,
          role: member.role,
          joinedAt: member.joined_at.toISOString(),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof Error && error.message === "USER_NOT_FOUND") {
      return NextResponse.json(
        {
          success: false,
          error: "No registered user found with that email address.",
        },
        { status: 404 },
      );
    }
    if (error instanceof Error && error.message === "ALREADY_MEMBER") {
      return NextResponse.json(
        { success: false, error: "User is already a member of this workspace." },
        { status: 409 },
      );
    }
    console.error("Failed to add workspace member:", error);
    return NextResponse.json(
      { success: false, error: "Failed to add workspace member." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { workspaceId } = await context.params;
    const caller = await getCallerMembership(userId, workspaceId);
    if (!caller || caller.role !== "owner") {
      return NextResponse.json(
        { success: false, error: "Only workspace owners can change roles." },
        { status: 403 },
      );
    }

    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = UpdateRoleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid role update payload." },
        { status: 400 },
      );
    }

    await prisma.workspace_members.updateMany({
      where: { id: parsed.data.memberId, workspace_id: workspaceId },
      data: { role: parsed.data.role },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to update member role:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update member role." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const userId = await verifySession();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { workspaceId } = await context.params;
    const caller = await getCallerMembership(userId, workspaceId);
    if (!caller || (caller.role !== "owner" && caller.role !== "admin")) {
      return NextResponse.json(
        {
          success: false,
          error: "Only workspace owners or admins can remove members.",
        },
        { status: 403 },
      );
    }

    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = RemoveMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid member ID." },
        { status: 400 },
      );
    }

    if (parsed.data.memberId === caller.id) {
      return NextResponse.json(
        { success: false, error: "You cannot remove yourself." },
        { status: 400 },
      );
    }

    await prisma.workspace_members.deleteMany({
      where: { id: parsed.data.memberId, workspace_id: workspaceId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to remove member:", error);
    return NextResponse.json(
      { success: false, error: "Failed to remove member." },
      { status: 500 },
    );
  }
}
