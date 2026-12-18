import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { verifySession } from "@/lib/security/session";
import { SiteFooter } from "@/modules/landing/components/cta-footer-section";
import { LandingHeader } from "@/modules/landing/components/landing-header";

export const instant = false;

export default async function SignupLayout({
  children,
}: {
  children: ReactNode;
}) {
  const userId = await verifySession();
  if (userId) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50">
      <LandingHeader />
      <div className="flex flex-1 flex-col">{children}</div>
      <SiteFooter />
    </div>
  );
}
