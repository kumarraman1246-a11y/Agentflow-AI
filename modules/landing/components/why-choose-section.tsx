import { CheckCircle2 } from "lucide-react";

const ADVANTAGES = [
  {
    title: "AI-Driven Business Automation",
    detail:
      "Combine conversational AI with structured workflow execution instead of isolated chat prompts.",
  },
  {
    title: "Centralized Workflow Management",
    detail:
      "Build, dry-test, publish, schedule, and monitor all automations in one workspace.",
  },
  {
    title: "Reusable Business Tools",
    detail:
      "Use the same Customer, Document, Task, and Email tools across both AI Chat and Workflows.",
  },
  {
    title: "Controlled Tool Execution",
    detail:
      "Every action passes through strict workspace permission checks and input validation.",
  },
  {
    title: "Human-in-the-Loop Approvals",
    detail:
      "Pause sensitive actions for explicit approval before any external changes happen.",
  },
  {
    title: "Reliable Background Processing",
    detail:
      "Run multi-step workflows asynchronously in the background with full logs and retry support.",
  },
  {
    title: "Scalable, Modular Architecture",
    detail:
      "Built for dependable performance with stateful execution, saved progress, and clean workspace separation.",
  },
];

export function WhyChooseSection() {
  return (
    <section className="border-b border-zinc-200/80 bg-zinc-50/50 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Why Choose AgentFlow AI
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
              Built for Reliability, Safety, and Operational Clarity
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-600">
              AgentFlow AI bridges the gap between flexible AI reasoning and
              dependable business process execution.
            </p>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:col-span-7">
            {ADVANTAGES.map((adv) => (
              <div
                key={adv.title}
                className="flex items-start gap-2.5 rounded-xl border border-zinc-200 bg-white p-4"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <div>
                  <h3 className="text-xs font-semibold text-zinc-900">
                    {adv.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                    {adv.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
