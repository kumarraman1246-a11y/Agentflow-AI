import { ArrowRight, BookOpen, Sparkles } from "lucide-react";
import Link from "next/link";
import { CopyrightYear } from "./copyright-year";

export function SiteFooter() {
  return (
    <footer className="border-t border-zinc-200 bg-zinc-50/80">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-zinc-900"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <span className="text-sm font-semibold tracking-tight">
                AgentFlow AI
              </span>
            </Link>
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-zinc-600">
              AI-powered autonomous business workflow automation platform
              combining multi-model AI chat, intelligent agents, business tools,
              human-in-the-loop approvals, and background execution.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-[11px] font-medium text-zinc-600">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Enterprise Workflow &amp; Agent Platform
            </div>
          </div>

          <div className="lg:col-span-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-900">
              Product
            </p>
            <ul className="mt-3.5 space-y-2.5 text-xs text-zinc-600">
              <li>
                <Link href="/#features" className="hover:text-zinc-900">
                  Features
                </Link>
              </li>
              <li>
                <Link href="/#agents" className="hover:text-zinc-900">
                  AI Agents
                </Link>
              </li>
              <li>
                <Link href="/#workflows" className="hover:text-zinc-900">
                  Workflows
                </Link>
              </li>
              <li>
                <Link href="/#integrations" className="hover:text-zinc-900">
                  Integrations
                </Link>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-900">
              Resources
            </p>
            <ul className="mt-3.5 space-y-2.5 text-xs text-zinc-600">
              <li>
                <Link href="/docs" className="hover:text-zinc-900">
                  Documentation
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-zinc-900">
                  Workspace Dashboard
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-zinc-900">
                  Sign In
                </Link>
              </li>
              <li>
                <Link href="/signup" className="hover:text-zinc-900">
                  Get Started
                </Link>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-900">
              Legal
            </p>
            <ul className="mt-3.5 space-y-2.5 text-xs text-zinc-600">
              <li>
                <Link href="/privacy" className="hover:text-zinc-900">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-zinc-900">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-200 pt-6 text-xs text-zinc-500">
          <p>© <CopyrightYear /> AgentFlow AI. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link href="/docs" className="hover:text-zinc-900">
              Documentation
            </Link>
            <Link href="/privacy" className="hover:text-zinc-900">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-zinc-900">
              Terms
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function CtaFooterSection({
  isAuthenticated = false,
}: {
  isAuthenticated?: boolean;
}) {
  return (
    <>
      <section className="border-b border-zinc-200/80 bg-zinc-900 py-16 text-white sm:py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Ready to Make Your Business Work Smarter?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-zinc-300">
            Start building intelligent agents and automated workflows with
            AgentFlow AI.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={isAuthenticated ? "/dashboard" : "/signup"}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-5 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-100"
            >
              {isAuthenticated ? "Go to Dashboard" : "Get Started"}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/docs"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-5 text-sm font-medium text-white transition-colors hover:bg-zinc-700"
            >
              <BookOpen className="h-4 w-4" />
              Read Documentation
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
