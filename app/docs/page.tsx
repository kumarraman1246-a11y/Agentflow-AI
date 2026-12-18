import type { Metadata } from "next";
import { DocsPortal } from "@/modules/docs/components/docs-portal";

export const metadata: Metadata = {
  title: "Documentation · AgentFlow AI",
  description:
    "Complete beginner-to-advanced documentation for AgentFlow AI: AI Chat, LangGraph Agents, Business Tools, Visual Workflows, Approvals, and Security.",
};

export default function DocsPage() {
  return <DocsPortal />;
}
