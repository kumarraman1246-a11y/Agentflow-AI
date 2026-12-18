import { AssetVisual } from "./asset-visual";

const USER_INTEGRATIONS = [
  {
    name: "Gmail",
    detail: "Connect your email account to read messages and draft or send replies.",
  },
  {
    name: "Google Sheets",
    detail: "Read, append, and update spreadsheet rows directly from workflows.",
  },
  {
    name: "Slack",
    detail: "Send instant team notifications and updates to your Slack channels.",
  },
  {
    name: "Discord",
    detail: "Deliver automated alerts and summaries to Discord channels.",
  },
  {
    name: "Telegram",
    detail: "Send automated notifications and updates via Telegram.",
  },
  {
    name: "GitHub",
    detail: "Track and list repository issues directly from AI Chat or workflows.",
  },
  {
    name: "Custom REST & OpenAPI",
    detail: "Connect any external API by importing an OpenAPI spec or request snippet.",
  },
];

const PLATFORM_PILLARS = [
  {
    category: "AI Models",
    items: ["Google Gemini", "Groq Fast Inference"],
  },
  {
    category: "Agent Intelligence",
    items: ["Multi-Step Planning", "Stateful Memory", "Result Verification"],
  },
  {
    category: "Automation Engine",
    items: ["Visual Workflow Builder", "Webhooks & Schedules", "Background Execution"],
  },
  {
    category: "Security & Control",
    items: ["Human-in-the-Loop Approvals", "Workspace Isolation", "Encrypted Credentials"],
  },
];

export function TechIntegrationsSection() {
  return (
    <section
      id="integrations"
      className="border-b border-zinc-200/80 bg-zinc-50/50 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Integrations &amp; Capabilities
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
            Connected Business Tools &amp; Enterprise-Ready Foundation
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-zinc-600">
            Connect the apps your team already uses while running on reliable,
            permission-controlled automation.
          </p>
        </div>

        <div className="mt-10 grid items-start gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-xl border border-zinc-200 bg-white p-6">
              <h3 className="text-sm font-semibold text-zinc-900">
                External Integrations Available to Users
              </h3>
              <p className="mt-1 text-xs text-zinc-500">
                Test safely in Mock Mode or connect your live accounts with
                encrypted credentials.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {USER_INTEGRATIONS.map((item) => (
                  <div
                    key={item.name}
                    className="rounded-lg border border-zinc-200/80 bg-zinc-50/60 p-3"
                  >
                    <p className="text-xs font-semibold text-zinc-900">
                      {item.name}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-zinc-600">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-6">
              <h3 className="text-sm font-semibold text-zinc-900">
                Platform Foundation
              </h3>
              <p className="mt-1 text-xs text-zinc-500">
                Core capabilities built into every workspace.
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {PLATFORM_PILLARS.map((group) => (
                  <div key={group.category}>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      {group.category}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {group.items.map((item) => (
                        <span
                          key={item}
                          className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-700"
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <AssetVisual
              src="/assets/agents-tools-hub.png"
              alt="AgentFlow AI central agent hub connected to Customers, Documents, Email, Slack, Google Sheets, and Approvals"
              width={1200}
              height={900}
              fallback={
                <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-2xs">
                  <p className="text-xs font-semibold text-zinc-900">
                    Built-In Business Tools (8 Active)
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Accessible from AI Chat and Workflow Agent steps:
                  </p>
                  <div className="mt-4 space-y-2 text-xs">
                    {[
                      "Customer Search & Insights",
                      "Customer Creator (Approval)",
                      "Workspace Data Reader",
                      "Document Search (PDF, DOCX, TXT, MD)",
                      "Web Page & RSS Reader",
                      "Task Creator (Approval)",
                      "Email Assistant (Approval)",
                    ].map((label) => (
                      <div
                        key={label}
                        className="rounded-md border border-zinc-200 bg-zinc-50/70 px-3 py-2 font-medium text-zinc-800"
                      >
                        {label}
                      </div>
                    ))}
                  </div>
                </div>
              }
            />
          </div>
        </div>
      </div>
    </section>
  );
}
