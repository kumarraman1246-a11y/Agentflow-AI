export type WorkspacePlanId = "free" | "pro" | "enterprise";

export interface PlanDefinition {
  id: WorkspacePlanId;
  name: string;
  priceLabel: string;
  description: string;
  limits: {
    monthlyTokens: number;
    monthlyWorkflowRuns: number;
    storageMb: number;
  };
  features: string[];
}

export const WORKSPACE_PLANS: Record<WorkspacePlanId, PlanDefinition> = {
  free: {
    id: "free",
    name: "Free",
    priceLabel: "$0 / month",
    description: "For individuals exploring AI chat, agents, and workflows.",
    limits: {
      monthlyTokens: 100_000,
      monthlyWorkflowRuns: 100,
      storageMb: 50,
    },
    features: [
      "100,000 monthly AI tokens",
      "100 monthly workflow runs",
      "50 MB knowledge-base storage",
      "Up to 2 workspace API keys",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    priceLabel: "$49 / month",
    description: "For growing teams automating daily customer and ops workflows.",
    limits: {
      monthlyTokens: 2_000_000,
      monthlyWorkflowRuns: 2_500,
      storageMb: 1_024,
    },
    features: [
      "2,000,000 monthly AI tokens",
      "2,500 monthly workflow runs",
      "1 GB knowledge-base storage",
      "Unlimited API keys & webhook logs",
    ],
  },
  enterprise: {
    id: "enterprise",
    name: "Enterprise",
    priceLabel: "Custom",
    description: "For organizations requiring high throughput and full auditability.",
    limits: {
      monthlyTokens: 20_000_000,
      monthlyWorkflowRuns: 50_000,
      storageMb: 10_240,
    },
    features: [
      "20,000,000 monthly AI tokens",
      "50,000 monthly workflow runs",
      "10 GB knowledge-base storage",
      "Dedicated audit log retention & RBAC",
    ],
  },
};

export function getPlanDefinition(plan: string | null | undefined): PlanDefinition {
  if (plan === "pro" || plan === "enterprise" || plan === "free") {
    return WORKSPACE_PLANS[plan];
  }
  return WORKSPACE_PLANS.free;
}
