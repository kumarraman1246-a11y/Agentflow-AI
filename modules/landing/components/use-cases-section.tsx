import {
  CheckSquare,
  FileSearch,
  Mail,
  ShieldAlert,
  UserCheck,
  Users,
  Workflow,
} from "lucide-react";

const USE_CASES = [
  {
    icon: Users,
    title: "Customer Onboarding Automation",
    description:
      "Trigger a workflow when a new customer is added, analyze their profile, draft a welcome email, and queue follow-up tasks automatically.",
  },
  {
    icon: UserCheck,
    title: "Customer Information Analysis",
    description:
      "Ask AI Chat to inspect customer records, recent tasks, and account notes to surface actionable summaries in seconds.",
  },
  {
    icon: Mail,
    title: "Automated Email Generation",
    description:
      "Generate tailored customer communications via Gmail or email connectors with mandatory human approval before sending.",
  },
  {
    icon: CheckSquare,
    title: "Follow-Up Task Creation",
    description:
      "Automatically create and link follow-up tasks to customer records when workflows or AI agents identify action items.",
  },
  {
    icon: Workflow,
    title: "Business Process Automation",
    description:
      "Connect webhooks, cron schedules, conditional branching, and REST APIs into repeatable background workflows.",
  },
  {
    icon: FileSearch,
    title: "AI-Powered Operational Assistance",
    description:
      "Upload PDFs, DOCX, and Markdown playbooks to a workspace Knowledge Base and query them directly in AI Chat.",
  },
  {
    icon: ShieldAlert,
    title: "Approval-Based Operations",
    description:
      "Keep humans in control of sensitive actions by routing high-impact tool calls through the Approvals inbox.",
  },
];

export function UseCasesSection() {
  return (
    <section className="border-b border-zinc-200/80 bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Practical Applications
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
            How Teams Use AgentFlow AI Every Day
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-zinc-600">
            Designed for real operational workflows across customer management,
            internal knowledge, and multi-app coordination.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {USE_CASES.map((uc) => {
            const Icon = uc.icon;
            return (
              <div
                key={uc.title}
                className="rounded-xl border border-zinc-200 bg-zinc-50/40 p-5"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-800">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="mt-3.5 text-sm font-semibold text-zinc-900">
                  {uc.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
                  {uc.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
