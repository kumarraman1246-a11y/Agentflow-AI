import { AssetVisual } from "./asset-visual";

const PIPELINE_STEPS = [
  {
    step: "01",
    title: "User Submits a Request",
    description:
      "Start via AI Chat, a manual workflow run, an incoming webhook, or a scheduled cron trigger.",
  },
  {
    step: "02",
    title: "AI Understands the Requirement",
    description:
      "The selected Gemini or Groq model interprets intent and workspace context.",
  },
  {
    step: "03",
    title: "Agent Creates an Execution Plan",
    description:
      "Task planning structures the required steps before any tool runs.",
  },
  {
    step: "04",
    title: "Agent Selects Business Tools",
    description:
      "Permission checks validate which CRM, Document, Task, or Integration tools can execute.",
  },
  {
    step: "05",
    title: "Approval Requested When Required",
    description:
      "Sensitive write or external communication actions pause for human review.",
  },
  {
    step: "06",
    title: "Approved Tools Execute",
    description:
      "Authorized tools run their operations safely with workspace isolation.",
  },
  {
    step: "07",
    title: "Agent Verifies Results",
    description:
      "Result verification checks that all planned steps completed and outputs are valid.",
  },
  {
    step: "08",
    title: "Final Response Delivered",
    description:
      "The verified answer or workflow execution summary is delivered and logged.",
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="workflows"
      className="border-b border-zinc-200/80 bg-white py-16 sm:py-20"
    >
      <div id="agents" className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            How AgentFlow AI Works
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
            Deterministic, Guarded Execution From Request to Verification
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-zinc-600">
            Every agent run and workflow follows an auditable 8-step pipeline
            with human-in-the-loop safety.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PIPELINE_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-4"
            >
              <span className="font-mono text-xs font-semibold text-zinc-400">
                STEP {item.step}
              </span>
              <h3 className="mt-1.5 text-sm font-semibold text-zinc-900">
                {item.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
                {item.description}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-10">
          <AssetVisual
            src="/assets/workflow-orchestration.png"
            alt="AgentFlow AI workflow orchestration diagram showing Trigger, AI Analysis, Branching Condition, Human Approval, and Task Creation"
            width={1400}
            height={800}
            className="mx-auto max-w-4xl"
            fallback={
              <div className="mx-auto max-w-4xl rounded-xl border border-zinc-200 bg-zinc-50/70 p-6">
                <p className="text-center text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Example Workflow: Customer Registration Automation
                </p>
                <div className="mt-5 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  {[
                    ["Trigger", "Customer Registered"],
                    ["AI Agent", "Analyze Customer"],
                    ["Condition", "Check Priority"],
                    ["AI Action", "Draft Welcome Email"],
                    ["Approval", "Human Review"],
                    ["Action", "Create Follow-Up Task"],
                  ].map(([type, label]) => (
                    <div
                      key={label}
                      className="rounded-lg border border-zinc-200 bg-white p-3 text-center shadow-2xs"
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                        {type}
                      </p>
                      <p className="mt-1 text-xs font-semibold text-zinc-900">
                        {label}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            }
          />
        </div>
      </div>
    </section>
  );
}
