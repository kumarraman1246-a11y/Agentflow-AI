import type { Metadata } from "next";
import { AuditLogsDashboard } from "@/modules/audit/components/audit-logs-dashboard";

export const metadata: Metadata = {
  title: "Audit Logs · AgentFlow AI",
  description: "Security and operational audit trail for your workspace.",
};

export default function AuditLogsPage() {
  return <AuditLogsDashboard />;
}
