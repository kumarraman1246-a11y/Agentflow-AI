"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { logoutUser } from "@/modules/auth/store/auth.slice";

export function LogoutButton() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const loading = useAppSelector((state) => state.auth.loading);

  async function handleLogout() {
    const action = await dispatch(logoutUser());
    if (logoutUser.rejected.match(action)) {
      toast.error(action.payload ?? "Something went wrong.");
      return;
    }
    router.replace("/login");
    router.refresh();
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => void handleLogout()}
      loading={loading}
      className="h-8 gap-1.5 text-xs text-zinc-700 hover:text-zinc-900"
    >
      {!loading && <LogOut className="h-3.5 w-3.5" />}
      <span>Sign out</span>
    </Button>
  );
}
