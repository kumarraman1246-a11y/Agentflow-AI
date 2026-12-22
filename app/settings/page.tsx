import type { Metadata } from "next";
import { SettingsDashboard } from "@/modules/workspaces/components/settings-dashboard";

export const metadata: Metadata = {
  title: "Settings",
};

export default function SettingsPage() {
  return <SettingsDashboard />;
}
