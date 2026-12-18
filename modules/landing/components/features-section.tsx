import {
  Bot,
  Cpu,
  MessageSquare,
  ShieldCheck,
  Workflow,
  Wrench,
} from "lucide-react";

const FEATURES = [
  {
    title: "AI-Powered Chat",
    icon: MessageSquare,
    points: [
      "Interactive AI conversations with streaming responses",
      "Persistent conversation history with rename & export",
      "Model selection across Google Gemini and Groq",
      "Structured responses with tool-call support",
    ],
  },
  {
    title: "Autonomous AI Agents",
    icon: Bot,
    points: [
      "Structured task planning before tool execution",
      "Automatic tool selection and multi-step reasoning",
      "Saved execution state across paused sessions",
      "Result verification, error handling, and retry logic",
    ],
  },
  {
    title: "Business Tool Integration",
    icon: Wrench,
    points: [
      "Customer search, customer analysis, and creation",
      "Email drafting & sending via connected providers",
      "Task creation and workspace database reading",
      "Permission-based execution with risk controls",
    ],
  },
  {
    title: "Workflow Automation",
    icon: Workflow,
    points: [
      "Visual node-based workflow editor and validator",
      "Manual, Webhook, and Cron schedule triggers",
      "AI Agent, Condition, Action, and Approval nodes",
      "Execution tracking with step-by-step node logs",
    ],
  },
  {
    title: "Human Approval System",
    icon: ShieldCheck,
    points: [
      "Automatic approval requests for sensitive actions",
      "Approve or reject from the Approvals inbox or chat",
      "Controlled execution with full argument previews",
      "Automatic expiration and workflow resumption",
    ],
  },
  {
    title: "Background Execution",
    icon: Cpu,
    points: [
      "Queue-based background workflow processing",
      "Dedicated workers for reliable, non-blocking runs",
      "Live status tracking (pending, running, completed)",
      "Retry and cancel controls for active or failed runs",
    ],
  },
];

export function FeaturesSection() {
  return (
    <section
      id="features"
      className="border-b border-zinc-200/80 bg-zinc-50/50 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Platform Capabilities
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
            Built for Real Business Automation
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-zinc-600">
            Every capability below is implemented and backed by AgentFlow
            AI&apos;s modular backend, queue worker, and approval engine.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="rounded-xl border border-zinc-200 bg-white p-6 shadow-2xs transition-colors hover:border-zinc-300"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-900">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-zinc-900">
                  {feature.title}
                </h3>
                <ul className="mt-3 space-y-2">
                  {feature.points.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2 text-xs leading-relaxed text-zinc-600"
                    >
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-400" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
