import {
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  GitBranch,
  MessageSquare,
  ShieldCheck,
  Workflow,
} from "lucide-react";
import Link from "next/link";
import { AssetVisual } from "./asset-visual";

export function HeroSection({
  isAuthenticated = false,
}: {
  isAuthenticated?: boolean;
}) {
  return (
    <section
      id="top"
      className="border-b border-zinc-200/80 bg-zinc-50/70 py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 shadow-2xs">
            <Bot className="h-3.5 w-3.5 text-zinc-900" />
            <span>Autonomous AI Agents &amp; Business Workflow Platform</span>
          </div>

          <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 sm:text-5xl sm:leading-[1.12]">
            Automate Your Business. Empower Your Workflow with AI.
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-zinc-600 sm:text-lg">
            Build intelligent AI agents, automate business workflows, connect
            powerful tools, and manage your operations from one unified
            platform.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={isAuthenticated ? "/dashboard" : "/signup"}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-zinc-900 px-5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-zinc-800"
            >
              {isAuthenticated ? "Go to Dashboard" : "Get Started"}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/docs"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-300 bg-white px-5 text-sm font-medium text-zinc-800 shadow-2xs transition-colors hover:bg-zinc-50"
            >
              <BookOpen className="h-4 w-4 text-zinc-600" />
              Explore Documentation
            </Link>
          </div>
        </div>

        <div className="mt-12 sm:mt-14">
          <AssetVisual
            src="/assets/hero-platform-preview.png"
            alt="AgentFlow AI workspace showing visual workflow builder, autonomous AI agent orchestration, and chat assistant"
            width={1600}
            height={1000}
            className="mx-auto max-w-5xl shadow-md"
            fallback={
              <div className="mx-auto max-w-5xl overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-md">
                <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-4 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-zinc-300" />
                    <span className="h-2.5 w-2.5 rounded-full bg-zinc-300" />
                    <span className="h-2.5 w-2.5 rounded-full bg-zinc-300" />
                  </div>
                  <span className="font-mono text-[11px] text-zinc-500">
                    agentflow-ai / workspace
                  </span>
                  <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    Connected
                  </span>
                </div>

                <div className="grid gap-0 md:grid-cols-12">
                  <div className="border-b border-zinc-200 bg-zinc-50/70 p-4 md:col-span-3 md:border-r md:border-b-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Workspace Modules
                    </p>
                    <ul className="mt-3 space-y-1.5 text-xs">
                      <li className="flex items-center gap-2 rounded-md bg-zinc-900 px-2.5 py-1.5 font-medium text-white">
                        <Workflow className="h-3.5 w-3.5" />
                        Workflows
                      </li>
                      <li className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-zinc-600">
                        <MessageSquare className="h-3.5 w-3.5" />
                        AI Chat
                      </li>
                      <li className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-zinc-600">
                        <Bot className="h-3.5 w-3.5" />
                        AI Agents
                      </li>
                      <li className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-zinc-600">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Approvals
                      </li>
                    </ul>
                  </div>

                  <div className="p-5 md:col-span-9">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                      <div>
                        <p className="text-xs font-semibold text-zinc-900">
                          Customer Onboarding Automation
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          Trigger → AI Agent → Condition → Approval → Action
                        </p>
                      </div>
                      <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-[11px] font-medium text-zinc-700">
                        Published Workflow
                      </span>
                    </div>

                    <div className="mt-5 grid gap-3 sm:grid-cols-4">
                      <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3">
                        <p className="text-[11px] font-medium text-zinc-500">
                          1. Trigger
                        </p>
                        <p className="mt-1 text-xs font-semibold text-zinc-900">
                          New Customer
                        </p>
                      </div>
                      <div className="rounded-lg border border-zinc-200 bg-white p-3">
                        <p className="text-[11px] font-medium text-zinc-500">
                          2. AI Agent
                        </p>
                        <p className="mt-1 text-xs font-semibold text-zinc-900">
                          Analyze Profile
                        </p>
                      </div>
                      <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                        <div className="flex items-center gap-1 text-[11px] font-medium text-amber-800">
                          <GitBranch className="h-3 w-3" />
                          3. Approval Gate
                        </div>
                        <p className="mt-1 text-xs font-semibold text-zinc-900">
                          Review Welcome Email
                        </p>
                      </div>
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
                        <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          4. Action
                        </div>
                        <p className="mt-1 text-xs font-semibold text-zinc-900">
                          Create Follow-Up Task
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            }
          />
        </div>
      </div>
    </section>
  );
}
