import type { Metadata } from "next";
import { DeveloperDashboard } from "@/modules/developer/components/developer-dashboard";

export const metadata: Metadata = {
  title: "API Keys & Webhooks · AgentFlow AI",
  description: "Manage workspace API keys and inspect incoming webhook logs.",
};

export default function DeveloperPage() {
  return <DeveloperDashboard />;
}
