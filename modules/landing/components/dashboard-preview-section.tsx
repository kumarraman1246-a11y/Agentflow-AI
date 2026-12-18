"use client";

import {
  Activity,
  Bot,
  CheckCircle2,
  MessageSquare,
  ShieldCheck,
  Workflow,
  Wrench,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

type PreviewTabId =
  | "chat"
  | "agents"
  | "workflows"
  | "tools"
  | "approvals"
  | "monitoring";

const PREVIEW_TABS: Array<{
  id: PreviewTabId;
  label: string;
  icon: typeof MessageSquare;
  title: string;
  description: string;
  highlights: string[];
}> = [
  {
    id: "chat",
    label: "AI Chat",
    icon: MessageSquare,
    title: "Multi-Model Conversational Workspace",
    description:
      "Converse with Google Gemini or Groq models with persistent conversation history, streaming responses, tool selection, and retry support.",
    highlights: [
      "Select specific business tools or let AI choose automatically",
      "Persistent conversation threads with rename, export, and delete",
      "Inline approval prompts when an action requires human review",
    ],
  },
  {
    id: "agents",
    label: "AI Agents",
    icon: Bot,
    title: "Stateful Autonomous Agent Execution",
    description:
      "Agents plan structured steps, enforce workspace permissions, execute authorized tools, and verify outcomes before replying.",
    highlights: [
      "4-stage lifecycle: Understand → Guard → Execute → Verify",
      "Durable saved state for multi-step and paused runs",
      "Automatic retry handling for transient failures",
    ],
  },
  {
    id: "workflows",
    label: "Workflow Builder",
    icon: Workflow,
    title: "Visual Node-Based Automation Editor",
    description:
      "Design multi-step workflows with Trigger, AI Agent, Condition, Action, and Approval nodes, plus dry-run testing before publishing.",
    highlights: [
      "Supports Manual, Webhook, and Cron schedule triggers",
      "Conditional branching with visual data mapping between nodes",
      "Draft, Published, and Archived workflow lifecycle states",
    ],
  },
  {
    id: "tools",
    label: "Tool Management",
    icon: Wrench,
    title: "Permission-Guarded Business Tools",
    description:
      "8 built-in business tools covering CRM lookup, customer analysis, workspace records, document search, web fetching, tasks, and email.",
    highlights: [
      "Automatic execution for read-only lookups",
      "Mandatory approval policy for write and external actions",
      "Reusable across both AI Chat and Workflow nodes",
    ],
  },
  {
    id: "approvals",
    label: "Approvals",
    icon: ShieldCheck,
    title: "Human-in-the-Loop Approval Inbox",
    description:
      "Sensitive actions pause safely until an authorized user approves or rejects them from the Approvals inbox or inline chat.",
    highlights: [
      "Full argument preview before approving or rejecting",
      "Resumes paused AI agents and background workflows",
      "Automatic expiration handling for stale approval requests",
    ],
  },
  {
    id: "monitoring",
    label: "Execution History",
    icon: Activity,
    title: "Execution Monitoring & Logs",
    description:
      "Track workflow runs, node-level execution logs, model latency, token usage, and cancel or retry runs from one place.",
    highlights: [
      "Server-side paginated execution history with status filters",
      "Per-execution node timeline and step-by-step event logs",
      "One-click cancel for active runs and retry for failed runs",
    ],
  },
];

export function DashboardPreviewSection() {
  const [activeTab, setActiveTab] = useState<PreviewTabId>("chat");
  const current =
    PREVIEW_TABS.find((t) => t.id === activeTab) ?? PREVIEW_TABS[0];

  return (
    <section className="border-b border-zinc-200/80 bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Product Interface
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
            Every Operational Module in One Unified Workspace
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-zinc-600">
            Explore the implemented modules across AgentFlow AI—from interactive
            chat and autonomous agents to visual workflows and execution logs.
          </p>
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-2">
          {PREVIEW_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors",
                  active
                    ? "border-zinc-900 bg-zinc-900 text-white"
                    : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="mt-8 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50/70 p-6 sm:p-8">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-900">
                <current.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-xl font-semibold text-zinc-900">
                {current.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                {current.description}
              </p>
              <ul className="mt-5 space-y-2.5">
                {current.highlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-xs leading-relaxed text-zinc-700"
                  >
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                  <span className="text-xs font-semibold text-zinc-900">
                    {current.label} View
                  </span>
                  <span className="rounded bg-zinc-100 px-2 py-0.5 font-mono text-[11px] text-zinc-600">
                    {activeTab === "chat"
                      ? "/dashboard/chat"
                      : activeTab === "agents"
                        ? "/agents"
                        : activeTab === "workflows"
                          ? "/workflows"
                          : activeTab === "tools"
                            ? "/agents#tools"
                            : activeTab === "approvals"
                              ? "/approvals"
                              : "/executions"}
                  </span>
                </div>

                {activeTab === "chat" && (
                  <div className="mt-4 space-y-3 text-xs">
                    <div className="ml-auto max-w-[80%] rounded-lg bg-zinc-900 px-3.5 py-2.5 text-white">
                      Find Acme Corp and draft a follow-up task for onboarding.
                    </div>
                    <div className="max-w-[85%] rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-zinc-700">
                      <p className="font-medium text-zinc-900">
                        Approval Required: Create Task
                      </p>
                      <p className="mt-1 text-zinc-600">
                        Found customer Acme Corp. Ready to create follow-up task
                        &ldquo;Schedule onboarding call&rdquo;.
                      </p>
                    </div>
                  </div>
                )}

                {activeTab === "agents" && (
                  <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    {[
                      ["1. Understand", "Validates intent & builds tool plan"],
                      ["2. Guard", "Enforces workspace & risk permissions"],
                      ["3. Execute", "Runs tools or pauses for approval"],
                      ["4. Verify", "Checks outputs before replying"],
                    ].map(([step, detail]) => (
                      <div
                        key={step}
                        className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3"
                      >
                        <p className="text-xs font-semibold text-zinc-900">
                          {step}
                        </p>
                        <p className="mt-1 text-[11px] text-zinc-600">
                          {detail}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {activeTab === "workflows" && (
                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                    {[
                      "Trigger Node",
                      "AI Agent Node",
                      "Condition Node",
                      "Approval Node",
                      "Action Node",
                    ].map((node, i) => (
                      <div key={node} className="flex items-center gap-2">
                        <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 font-medium text-zinc-800">
                          {node}
                        </span>
                        {i < 4 && <span className="text-zinc-400">→</span>}
                      </div>
                    ))}
                  </div>
                )}

                {activeTab === "tools" && (
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {[
                      ["Customer Search", "Automatic"],
                      ["Customer Analyzer", "Automatic"],
                      ["Document Search", "Automatic"],
                      ["Task Creator", "Requires Approval"],
                      ["Email Assistant", "Requires Approval"],
                      ["Customer Creator", "Requires Approval"],
                    ].map(([tool, policy]) => (
                      <div
                        key={tool}
                        className="flex items-center justify-between rounded-md border border-zinc-200 px-3 py-2 text-xs"
                      >
                        <span className="font-medium text-zinc-800">{tool}</span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-medium",
                            policy === "Automatic"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700",
                          )}
                        >
                          {policy}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {activeTab === "approvals" && (
                  <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/50 p-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-zinc-900">
                        Pending Action: Send Onboarding Email
                      </span>
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                        Awaiting Approval
                      </span>
                    </div>
                    <p className="mt-1.5 text-zinc-600">
                      Execution pauses until an authorized workspace user clicks
                      Approve or Reject.
                    </p>
                  </div>
                )}

                {activeTab === "monitoring" && (
                  <div className="mt-4 space-y-2 text-xs">
                    {[
                      ["Completed", "Customer Onboarding Flow", "50.9s"],
                      ["Awaiting Approval", "Support Triage Flow", "—"],
                      ["Failed (Retryable)", "Weekly Digest Flow", "9.9s"],
                    ].map(([status, name, duration]) => (
                      <div
                        key={name}
                        className="flex items-center justify-between rounded-md border border-zinc-200 px-3 py-2"
                      >
                        <span className="font-medium text-zinc-800">{name}</span>
                        <div className="flex items-center gap-3">
                          <span className="text-zinc-500">{duration}</span>
                          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700">
                            {status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
