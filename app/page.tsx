import type { Metadata } from "next";
import { verifySession } from "@/lib/security/session";
import { CtaFooterSection } from "@/modules/landing/components/cta-footer-section";
import { DashboardPreviewSection } from "@/modules/landing/components/dashboard-preview-section";
import { FeaturesSection } from "@/modules/landing/components/features-section";
import { HeroSection } from "@/modules/landing/components/hero-section";
import { HowItWorksSection } from "@/modules/landing/components/how-it-works-section";
import { LandingHeader } from "@/modules/landing/components/landing-header";
import { TechIntegrationsSection } from "@/modules/landing/components/tech-integrations-section";
import { UseCasesSection } from "@/modules/landing/components/use-cases-section";
import { WhyChooseSection } from "@/modules/landing/components/why-choose-section";

export const metadata: Metadata = {
  title: "AgentFlow AI · Autonomous Business Workflow Automation",
  description:
    "Build intelligent AI agents, automate business workflows, connect powerful tools, and manage human-in-the-loop approvals from one unified platform.",
  openGraph: {
    title: "AgentFlow AI · Autonomous Business Workflow Automation",
    description:
      "AI-powered autonomous business workflow automation with LangGraph agents, business tools, human approvals, and background execution.",
    type: "website",
  },
};

export const instant = false;

export default async function HomePage() {
  const isAuthenticated = Boolean(await verifySession());

  return (
    <div className="flex min-h-screen flex-col bg-white text-zinc-900">
      <LandingHeader isAuthenticated={isAuthenticated} />
      <main className="flex-1">
        <HeroSection isAuthenticated={isAuthenticated} />
        <DashboardPreviewSection />
        <FeaturesSection />
        <HowItWorksSection />
        <TechIntegrationsSection />
        <UseCasesSection />
        <WhyChooseSection />
      </main>
      <CtaFooterSection isAuthenticated={isAuthenticated} />
    </div>
  );
}
