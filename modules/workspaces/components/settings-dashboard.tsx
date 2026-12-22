"use client";

import { KeyRound, Save, Trash2, UserPlus, Users } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Loader } from "@/components/ui/loader";
import { Select } from "@/components/ui/select";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  fetchAllWorkspaces,
  fetchWorkspaceMembers,
  inviteWorkspaceMember,
  removeWorkspaceMember,
  setActiveWorkspaceId,
  updateUserProfile,
  updateWorkspaceMemberRole,
} from "@/modules/workspaces/store/workspaces.slice";

export function SettingsDashboard() {
  const dispatch = useAppDispatch();
  const {
    items: workspaces,
    activeWorkspaceId,
    members,
    loadingMembers,
    inviting,
    savingProfile,
  } = useAppSelector((state) => state.workspaces);

  // Team invite form
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "member">("member");

  // Profile form
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    void dispatch(fetchAllWorkspaces());
    fetch("/api/auth/profile")
      .then((r) => r.json())
      .then(
        (json: {
          success?: boolean;
          profile?: { fullName: string; email: string };
        }) => {
          if (json.success && json.profile) {
            setFullName(json.profile.fullName);
            setEmail(json.profile.email);
          }
        },
      )
      .catch(() => {});
  }, [dispatch]);

  useEffect(() => {
    if (!activeWorkspaceId) return;
    void dispatch(fetchWorkspaceMembers(activeWorkspaceId));
  }, [dispatch, activeWorkspaceId]);

  async function handleInviteMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeWorkspaceId || !inviteEmail.trim() || inviting) return;

    const action = await dispatch(
      inviteWorkspaceMember({
        workspaceId: activeWorkspaceId,
        email: inviteEmail.trim(),
        role: inviteRole,
      }),
    );

    if (inviteWorkspaceMember.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to add member.");
      return;
    }

    toast.success(`Added ${action.payload.email} to workspace.`);
    setInviteEmail("");
  }

  async function handleRoleChange(
    memberId: string,
    role: "owner" | "admin" | "member",
  ) {
    if (!activeWorkspaceId) return;
    const action = await dispatch(
      updateWorkspaceMemberRole({
        workspaceId: activeWorkspaceId,
        memberId,
        role,
      }),
    );
    if (updateWorkspaceMemberRole.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to update role.");
      return;
    }
    toast.success("Member role updated.");
  }

  async function handleRemoveMember(memberId: string) {
    if (!activeWorkspaceId) return;
    const action = await dispatch(
      removeWorkspaceMember({ workspaceId: activeWorkspaceId, memberId }),
    );
    if (removeWorkspaceMember.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to remove member.");
      return;
    }
    toast.success("Member removed from workspace.");
  }

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingProfile) return;

    const action = await dispatch(
      updateUserProfile({
        fullName: fullName.trim() || undefined,
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
      }),
    );

    if (updateUserProfile.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to update profile.");
      return;
    }

    toast.success("Profile updated.");
    setCurrentPassword("");
    setNewPassword("");
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
          Workspace &amp; Profile Settings
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Manage your active workspace team members, roles, and personal account
          security.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="h-4 w-4 text-zinc-500" />
                Workspace Team
              </CardTitle>
              <CardDescription>
                Add registered users and manage workspace roles.
              </CardDescription>
            </div>
            {workspaces.length > 0 && (
              <Select
                aria-label="Select workspace"
                value={activeWorkspaceId}
                onChange={(e) => dispatch(setActiveWorkspaceId(e.target.value))}
                className="h-8 w-44 text-xs"
              >
                {workspaces.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </Select>
            )}
          </CardHeader>

          <CardContent className="space-y-4">
            <form onSubmit={handleInviteMember} className="flex flex-wrap gap-2">
              <Input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="colleague@company.com"
                className="min-w-[200px] flex-1"
                required
              />
              <Select
                aria-label="Member role"
                value={inviteRole}
                onChange={(e) =>
                  setInviteRole(e.target.value as "admin" | "member")
                }
                className="w-28"
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </Select>
              <Button
                type="submit"
                size="sm"
                loading={inviting}
                disabled={!activeWorkspaceId || !inviteEmail.trim()}
              >
                {!inviting && <UserPlus className="mr-1.5 h-3.5 w-3.5" />}
                Add Member
              </Button>
            </form>

            {loadingMembers ? (
              <Loader centered label="Loading team members" />
            ) : members.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-500">
                No team members found.
              </p>
            ) : (
              <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
                {members.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-zinc-900">
                        {m.fullName || m.email}
                      </p>
                      <p className="truncate text-[11px] text-zinc-500">
                        {m.email}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {m.role === "owner" ? (
                        <Badge variant="success">Owner</Badge>
                      ) : (
                        <select
                          aria-label={`Role for ${m.email}`}
                          value={m.role}
                          onChange={(e) =>
                            void handleRoleChange(
                              m.id,
                              e.target.value as "owner" | "admin" | "member",
                            )
                          }
                          className="rounded border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium"
                        >
                          <option value="member">Member</option>
                          <option value="admin">Admin</option>
                          <option value="owner">Owner</option>
                        </select>
                      )}
                      {m.role !== "owner" && (
                        <button
                          type="button"
                          onClick={() => void handleRemoveMember(m.id)}
                          aria-label={`Remove ${m.email}`}
                          className="cursor-pointer rounded p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="h-4 w-4 text-zinc-500" />
              Profile &amp; Security
            </CardTitle>
            <CardDescription>
              Update your display name or change your password.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">
                  Email
                </label>
                <Input value={email} disabled className="bg-zinc-50" />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">
                  Full Name
                </label>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your name"
                />
              </div>

              <div className="border-t border-zinc-100 pt-3">
                <p className="mb-2 text-xs font-medium text-zinc-700">
                  Change Password (optional)
                </p>
                <div className="space-y-2.5">
                  <Input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Current password"
                  />
                  <Input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (min 6 chars)"
                  />
                </div>
              </div>

              <Button type="submit" loading={savingProfile} className="w-full">
                {!savingProfile && <Save className="mr-1.5 h-3.5 w-3.5" />}
                Save Profile
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
