import type { Metadata } from "next";
import { BillingDashboard } from "@/modules/billing/components/billing-dashboard";

export const metadata: Metadata = {
  title: "Usage & Billing · AgentFlow AI",
  description: "Monitor monthly AI token, workflow, and storage quotas.",
};

export default function BillingPage() {
  return <BillingDashboard />;
}
