export interface DocToolSpec {
  label: string;
  purpose: string;
  problemSolved: string;
  inputs: string;
  output: string;
  permissions: string;
  approvalRequired: string;
  example: string;
}

export interface DocSection {
  id: string;
  category: string;
  title: string;
  summary: string;
  headings: Array<{ id: string; label: string }>;
  paragraphs: Array<{
    headingId: string;
    heading: string;
    body: string[];
    bullets?: string[];
    codeBlock?: string;
  }>;
  tools?: DocToolSpec[];
  faqs?: Array<{ q: string; a: string }>;
}

export const DOC_SECTIONS: DocSection[] = [
  {
    id: "introduction",
    category: "Overview",
    title: "1. Introduction to AgentFlow AI",
    summary:
      "Learn what AgentFlow AI is, why it was built, who it is for, and its core capabilities.",
    headings: [
      { id: "what-is-agentflow", label: "What is AgentFlow AI?" },
      { id: "problems-solved", label: "Problems It Solves" },
      { id: "who-is-it-for", label: "Who Should Use It?" },
      { id: "core-capabilities", label: "Main Platform Capabilities" },
    ],
    paragraphs: [
      {
        headingId: "what-is-agentflow",
        heading: "What is AgentFlow AI?",
        body: [
          "AgentFlow AI is an AI-powered autonomous business workflow automation platform. It brings together conversational AI chat, autonomous agents, reusable business tools, visual multi-step workflows, human-in-the-loop approvals, and background execution in one unified workspace.",
        ],
      },
      {
        headingId: "problems-solved",
        heading: "Problems It Solves",
        body: [
          "Standard AI chat tools can answer questions, but they cannot safely update customer records, trigger multi-step processes, or pause for human sign-off. AgentFlow AI solves this by connecting AI reasoning to permission-checked business tools and durable workflow execution.",
        ],
      },
      {
        headingId: "who-is-it-for",
        heading: "Who Should Use It?",
        body: [
          "Operations teams, customer success managers, founders, and business builders who want to automate customer onboarding, document Q&A, task creation, email drafting, and cross-app notifications without losing human oversight.",
        ],
      },
      {
        headingId: "core-capabilities",
        heading: "Main Platform Capabilities",
        body: [
          "Every capability in AgentFlow AI is organized into dedicated workspace modules:",
        ],
        bullets: [
          "AI Chat: Multi-model conversations with streaming responses, Agent Personas, file attachments, voice input, and tool execution.",
          "Customers & Tasks: Workspace CRM directory (with CSV import/export) and Kanban/list task tracking.",
          "AI Agents: Autonomous LangGraph runtime with 23+ built-in business, workflow, and integration tools.",
          "Workflows: Visual node editor with AI Workflow Generator, starter templates, version history, dry-run testing, webhooks, and Cron schedules.",
          "Monitoring & Notifications: Live execution history, step logs, cancel/retry controls, and mark-as-read notification alerts.",
          "Documents: Knowledge Base for PDF, DOCX, TXT, Markdown, and public URL indexing with RAG search.",
          "Integrations: Gmail, Google Sheets, Slack, Discord, Telegram, GitHub, and Custom REST / OpenAPI.",
          "Approvals: Human-in-the-loop inbox for approving or rejecting sensitive actions.",
          "Developer, Billing & Governance: Workspace API keys, webhook logs, token/cost usage & billing, audit logs, and team member settings.",
        ],
      },
    ],
  },
  {
    id: "getting-started",
    category: "Overview",
    title: "2. Getting Started",
    summary:
      "Register an account, sign in, understand the workspace dashboard, and start your first AI conversation.",
    headings: [
      { id: "access-platform", label: "Accessing & Registering" },
      { id: "understanding-dashboard", label: "Understanding the Dashboard" },
      { id: "first-conversation", label: "Creating Your First AI Conversation" },
    ],
    paragraphs: [
      {
        headingId: "access-platform",
        heading: "Accessing & Registering",
        body: [
          "Open the Sign Up page and enter your full name, email address, and password (at least 6 characters). After registering, sign in using your credentials.",
          "Your session keeps your workspace data, conversations, and connected accounts isolated to your workspace.",
        ],
      },
      {
        headingId: "understanding-dashboard",
        heading: "Understanding the Dashboard",
        body: [
          "Once signed in, you land on the Overview page, which displays 7-day execution metrics, success rates, active workflow runs, and pending approvals. Use the left sidebar or press Ctrl+K (Cmd+K on Mac) to jump to any module.",
        ],
      },
      {
        headingId: "first-conversation",
        heading: "Creating Your First AI Conversation",
        body: [
          "Navigate to AI Chat, choose an available model from the top-right selector, optionally pick a tool or prompt template, and send your message. Conversations are saved automatically in the left history sidebar.",
        ],
      },
    ],
  },
  {
    id: "ai-chat-guide",
    category: "Core Guides",
    title: "3. AI Chat Guide",
    summary:
      "Master model selection, prompt templates, conversation history, retries, and structured tool responses.",
    headings: [
      { id: "models-prompts", label: "Selecting Models & Sending Prompts" },
      { id: "templates-tools", label: "Templates & Tool Selection" },
      { id: "history-retries", label: "Conversation History, Errors & Retries" },
    ],
    paragraphs: [
      {
        headingId: "models-prompts",
        heading: "Selecting Models & Sending Prompts",
        body: [
          "AgentFlow AI automatically lists available models based on your workspace AI configuration (including Google Gemini and Groq). Select a model that supports tools when you want the assistant to search customers, query documents, or trigger actions.",
        ],
      },
      {
        headingId: "templates-tools",
        heading: "Templates, Personas & Tool Selection",
        body: [
          "Use the quick-prompt chips above the input box (Summarize Docs, Analyze Customer, Draft Email, Fetch Web / RSS, Run Workflow) to populate common operational prompts. You can leave the Tool selector on 'Auto (Let AI choose)' or pin a specific tool such as Workflows: List or Workflows: Run Workflow.",
          "You can also switch or create custom Agent Personas to give the assistant specialized system instructions, attach files, or use voice dictation directly from the chat composer.",
        ],
      },
      {
        headingId: "history-retries",
        heading: "Conversation History, Errors & Retries",
        body: [
          "All conversations appear in the sidebar where you can open, rename, export, or delete them. If a request fails due to a temporary provider issue, use the Retry button to resend without retyping your prompt.",
        ],
      },
    ],
  },
  {
    id: "ai-agents-guide",
    category: "Core Guides",
    title: "4. AI Agents Guide",
    summary:
      "Understand how autonomous agents plan, guard permissions, execute tools, maintain state, and verify results.",
    headings: [
      { id: "agent-lifecycle", label: "How Agent Planning & Execution Work" },
      { id: "state-verification", label: "State Management, Verification & Retries" },
      { id: "agent-example", label: "Practical Customer Task Example" },
    ],
    paragraphs: [
      {
        headingId: "agent-lifecycle",
        heading: "How Agent Planning & Execution Work",
        body: [
          "Every agent request runs through a structured 4-stage pipeline:",
        ],
        bullets: [
          "1. Understand: Reviews your request and creates an ordered step plan.",
          "2. Check Permissions: Verifies workspace ownership and tool safety rules.",
          "3. Take Action: Runs automatic tools or pauses to create an approval request for sensitive actions.",
          "4. Verify Results: Confirms all planned steps succeeded and no required outputs are missing.",
        ],
      },
      {
        headingId: "state-verification",
        heading: "State Management, Verification & Retries",
        body: [
          "Agent progress is saved automatically so paused runs (such as those awaiting human approval) can resume seamlessly from the exact step where they paused. Temporary failures are classified for safe retries.",
        ],
      },
      {
        headingId: "agent-example",
        heading: "Practical Customer Task Example",
        body: [
          "Suppose you ask: 'Analyze Acme Corp and create a follow-up task for next week.' The agent plans two steps: (1) run Customer Insights (automatic) to review Acme Corp's record and task history, and (2) run Task Creator (requires approval). It pauses at Step 2 and shows an approval card; once you click Approve, it creates the task and verifies completion.",
        ],
      },
    ],
  },
  {
    id: "business-tools-guide",
    category: "Core Guides",
    title: "5. Business Tools Guide",
    summary:
      "Complete reference for all 8 registered business tools, their parameters, permissions, and approval policies.",
    headings: [
      { id: "tool-overview", label: "Tool Execution & Policies" },
      { id: "tool-reference", label: "Available Tools Reference" },
    ],
    paragraphs: [
      {
        headingId: "tool-overview",
        heading: "Tool Execution & Policies",
        body: [
          "All tools validate inputs before running and enforce workspace isolation. Read-only tools execute automatically, while write or external-communication tools require human approval by default.",
        ],
      },
    ],
    tools: [
      {
        label: "Customer Search",
        purpose: "Search customer records in your active workspace.",
        problemSolved:
          "Eliminates manual filtering when looking up customer contact details or company info.",
        inputs: "Search query, optional result limit",
        output:
          "Matching customer records (name, email, phone, company, notes).",
        permissions: "Authenticated workspace read access.",
        approvalRequired: "No (Automatic)",
        example:
          "Search for customer 'Acme Corp' and summarize their contact info.",
      },
      {
        label: "Customer Insights",
        purpose: "Analyze customer profile, notes, and linked task history.",
        problemSolved:
          "Gives teams instant account health context before calls or renewals.",
        inputs: "Customer ID or search query",
        output:
          "Structured customer profile summary and engagement/task signals.",
        permissions: "Authenticated workspace read access.",
        approvalRequired: "No (Automatic)",
        example: "Analyze customer health for John Doe.",
      },
      {
        label: "Customer Creator",
        purpose: "Create a new customer profile in your workspace.",
        problemSolved:
          "Turns chat requests or workflow payloads into structured customer records.",
        inputs: "Full name (required), email, phone, company, notes",
        output: "Newly created customer profile and details.",
        permissions: "Authenticated workspace write access.",
        approvalRequired: "Yes (Requires Approval)",
        example:
          "Add a new customer named Jane Smith at Beta Inc (jane@beta.io).",
      },
      {
        label: "Workspace Data Reader",
        purpose: "Read structured workspace records (customers, tasks, etc.) safely.",
        problemSolved:
          "Provides controlled, read-only lookups across saved workspace data.",
        inputs: "Data type (customers or tasks), optional limit & filters",
        output: "List of matching workspace records.",
        permissions: "Strict workspace-scoped read access.",
        approvalRequired: "No (Automatic)",
        example: "List the 10 most recent tasks in my workspace.",
      },
      {
        label: "Document Search",
        purpose:
          "Search indexed PDF, DOCX, TXT, Markdown, and web documents.",
        problemSolved:
          "Finds answers buried inside uploaded company playbooks and guides.",
        inputs: "Workspace selection, question or search query, optional limit",
        output: "Top matching document excerpts with relevance scores.",
        permissions: "Workspace document read access.",
        approvalRequired: "No (Automatic)",
        example: "Search our onboarding guide for refund policy details.",
      },
      {
        label: "Web Page & RSS Reader",
        purpose:
          "Fetch and extract readable text from public web pages or RSS feeds.",
        problemSolved:
          "Lets agents summarize external docs, changelogs, or articles safely.",
        inputs: "Public web URL",
        output: "Extracted page title and clean text content.",
        permissions: "Protected public URL access only.",
        approvalRequired: "No (Automatic)",
        example: "Fetch and summarize https://example.com/release-notes.",
      },
      {
        label: "Task Creator",
        purpose:
          "Create and assign follow-up tasks linked to customers or workflows.",
        problemSolved:
          "Ensures action items from AI chats and workflows are tracked.",
        inputs: "Title, description, optional customer, priority, due date",
        output: "Created task record with status.",
        permissions: "Workspace task write access.",
        approvalRequired: "Yes (Requires Approval)",
        example: "Create a high-priority follow-up task for Acme Corp.",
      },
      {
        label: "Email Assistant",
        purpose:
          "Draft and send customer emails via connected Gmail or email providers.",
        problemSolved:
          "Automates personalized outreach while keeping humans in control of sending.",
        inputs: "Recipient email, subject, message body, optional context",
        output: "Drafted or sent email confirmation.",
        permissions: "Connected email integration + workspace access.",
        approvalRequired: "Yes (Requires Approval)",
        example:
          "Draft a welcome email to jane@beta.io introducing our onboarding team.",
      },
      {
        label: "Workflow List",
        purpose:
          "List saved automation workflows in the workspace, optionally filtered by status or name.",
        problemSolved:
          "Lets the AI assistant discover available automations before triggering or summarizing them.",
        inputs: "Optional status (draft, published, archived), search query, limit",
        output: "List of matching workflows with ID, name, status, trigger type, and node count.",
        permissions: "Workspace workflow read access (workflows:read).",
        approvalRequired: "No (Read-only)",
        example: "List my published workflows.",
      },
      {
        label: "Workflow Trigger",
        purpose:
          "Trigger a published workflow by ID or name directly from AI Chat with optional JSON payload.",
        problemSolved:
          "Turns conversational requests into background workflow executions without leaving AI Chat.",
        inputs: "workflowId or workflowName, optional triggerInput JSON",
        output: "Queued executionId, status, and direct /executions/[id] monitoring URL.",
        permissions: "Workspace workflow execute access (workflows:execute).",
        approvalRequired: "Yes (Requires Approval)",
        example: "Run the Customer Urgency Workflow with customerName Ada.",
      },
    ],
  },
  {
    id: "workflow-automation-guide",
    category: "Automation",
    title: "6. Workflow Automation Guide",
    summary:
      "Design or AI-generate visual workflows, connect nodes, configure triggers, and run background executions.",
    headings: [
      { id: "ai-workflow-generator", label: "AI Workflow Generator" },
      { id: "workflow-states", label: "Workflow Lifecycle & Node Types" },
      { id: "triggers-background", label: "Triggers & Background Execution" },
      {
        id: "onboarding-example",
        label: "Step-by-Step Example: Customer Onboarding",
      },
    ],
    paragraphs: [
      {
        headingId: "ai-workflow-generator",
        heading: "AI Workflow Generator",
        body: [
          "Click Generate with AI on the Workflows page or inside the Workflow Editor toolbar to describe an automation in plain English. AgentFlow AI converts your prompt into a validated, auto-laid-out node graph using registered tools and automatically configures Webhook or Cron triggers when detected.",
          "When referencing earlier node outputs inside Condition or Action nodes, use {{trigger.*}}, {{previous.finalResponse}}, or {{nodes.<nodeId>.finalResponse}}.",
        ],
      },
      {
        headingId: "workflow-states",
        heading: "Workflow Lifecycle & Node Types",
        body: [
          "Workflows support three lifecycle states: Draft (editable, testable via Dry Run), Published (ready for live execution and triggers), and Archived. Five node types are supported:",
        ],
        bullets: [
          "Trigger Node: Entry point (Manual, Webhook, or Scheduled interval).",
          "AI Agent Node: Runs an AI instruction with access to workspace tools.",
          "Condition Node: Evaluates rules on previous step outputs to branch True or False.",
          "Action Node: Executes a specific tool or integration step directly.",
          "Approval Node: Pauses workflow execution until a user approves or rejects.",
        ],
      },
      {
        headingId: "triggers-background",
        heading: "Triggers, Schedules & Version History",
        body: [
          "Workflows can be started manually, via HTTP Webhook (with optional API key authentication), on a recurring Cron schedule (managed in the Schedules tab), or directly from AI Chat.",
          "Every save creates a version snapshot—open History in the editor toolbar to inspect or restore previous versions. Published runs are queued in the background and can be inspected, cancelled, or retried in Monitoring.",
        ],
      },
      {
        headingId: "onboarding-example",
        heading: "Step-by-Step Example: Customer Onboarding",
        body: [
          "Here is how a complete 6-step onboarding workflow runs in AgentFlow AI:",
        ],
        codeBlock: `Customer Registration Trigger (Webhook / Manual)
  → AI Agent: Analyze Customer (reviews profile & company)
  → Condition: Check Customer Priority (e.g., enterprise vs standard)
  → Action / AI: Generate Welcome Email
  → Approval Node: Request Human Approval (pauses in Approvals)
  → Action: Create Follow-up Task (runs after approval)`,
      },
    ],
  },
  {
    id: "human-approval-guide",
    category: "Automation",
    title: "7. Human Approval Guide",
    summary:
      "Learn how approval requests are created, reviewed, approved or rejected, expired, and resumed.",
    headings: [
      { id: "why-approvals", label: "Why Approvals Are Required" },
      { id: "review-resume", label: "Reviewing, Expiration & Resumption" },
    ],
    paragraphs: [
      {
        headingId: "why-approvals",
        heading: "Why Approvals Are Required",
        body: [
          "Actions with external or persistent side effects—such as sending emails, creating customers, or creating tasks—require approval. This prevents unintended changes before a human verifies the details.",
        ],
      },
      {
        headingId: "review-resume",
        heading: "Reviewing, Expiration & Resumption",
        body: [
          "Pending requests appear in the Approvals inbox (and inline in AI Chat or the Workflow Execution modal). Clicking Approve resumes the paused agent or workflow right where it left off. Clicking Reject cancels the action safely. Requests also carry an expiration time so stale approvals cannot run unexpectedly.",
        ],
      },
    ],
  },
  {
    id: "integrations-technology",
    category: "Platform",
    title: "8. Integrations & Connected Apps",
    summary:
      "Connect external business services and manage Mock Mode vs. Live Mode credentials.",
    headings: [
      { id: "user-integrations", label: "External Integrations Available" },
      { id: "mock-vs-live", label: "Mock Mode vs. Live Mode" },
    ],
    paragraphs: [
      {
        headingId: "user-integrations",
        heading: "External Integrations Available",
        body: [
          "You can connect Gmail, Google Sheets, Slack, Discord, Telegram, GitHub, and Custom REST or OpenAPI services from the Integrations page.",
        ],
      },
      {
        headingId: "mock-vs-live",
        heading: "Mock Mode vs. Live Mode",
        body: [
          "Every integration supports Mock Mode for safe testing without sending real external messages, as well as Live Mode with encrypted OAuth 2.0 tokens or API keys.",
        ],
      },
    ],
  },
  {
    id: "security-permissions",
    category: "Platform",
    title: "9. Security & Permissions",
    summary:
      "Understand account authentication, workspace isolation, permission checks, and credential protection.",
    headings: [
      { id: "auth-isolation", label: "Authentication & Workspace Isolation" },
      { id: "tool-security", label: "Permission Checks & Encrypted Credentials" },
    ],
    paragraphs: [
      {
        headingId: "auth-isolation",
        heading: "Authentication & Workspace Isolation",
        body: [
          "Every protected page and action verifies your active session. Conversations, customers, documents, workflows, and execution logs are strictly scoped to your account and workspaces.",
        ],
      },
      {
        headingId: "tool-security",
        heading: "Permission Checks & Encrypted Credentials",
        body: [
          "Integration tokens and API keys are encrypted before storage and are never exposed back to the browser. All tool inputs are validated before execution.",
        ],
      },
    ],
  },
  {
    id: "workspace-operations",
    category: "Platform",
    title: "10. Tasks, Developer API, Billing & Governance",
    summary:
      "Manage workspace tasks, API keys, webhook logs, AI usage & billing, audit trails, and team settings.",
    headings: [
      { id: "tasks-management", label: "Tasks Management" },
      { id: "developer-api-webhooks", label: "API Keys & Webhook Logs" },
      { id: "billing-audit-settings", label: "Usage & Billing, Audit Logs & Settings" },
    ],
    paragraphs: [
      {
        headingId: "tasks-management",
        heading: "Tasks Management",
        body: [
          "The Tasks page provides both list and status-based views to track follow-ups created manually, by AI agents, or by workflow actions, with priority, due dates, and customer links.",
        ],
      },
      {
        headingId: "developer-api-webhooks",
        heading: "API Keys & Webhook Logs",
        body: [
          "In API & Webhooks (/developer), generate scoped workspace API keys to authenticate external webhook triggers (/api/webhooks/workflows/[workflowId]) and inspect incoming webhook delivery logs and status codes.",
        ],
      },
      {
        headingId: "billing-audit-settings",
        heading: "Usage & Billing, Audit Logs & Settings",
        body: [
          "Monitor AI token consumption and plan quotas in Usage & Billing (/billing), review workspace security and action history in Audit Logs (/audit-logs), and manage workspace members and your profile in Settings (/settings).",
        ],
      },
    ],
  },
  {
    id: "troubleshooting-faqs",
    category: "Support",
    title: "11. Troubleshooting & FAQs",
    summary:
      "Answers to common questions about AI responses, model availability, approvals, and workflow retries.",
    headings: [{ id: "common-questions", label: "Frequently Asked Questions" }],
    paragraphs: [],
    faqs: [
      {
        q: "Why is my AI response failing?",
        a: "Common causes include an unconfigured AI provider, temporary rate limits, or an external integration returning an error (such as an invalid webhook URL). Check the message and use Retry if the issue is temporary.",
      },
      {
        q: "Why is an AI model unavailable?",
        a: "A model is marked available only when its AI provider is configured and active for the workspace.",
      },
      {
        q: "Why does a tool require approval?",
        a: "Tools that create records or send external messages (such as Task Creator, Email Assistant, and Customer Creator) require human approval so you can review the details before execution.",
      },
      {
        q: "Why is my workflow not executing?",
        a: "Make sure the workflow is saved and published before triggering an execution. Draft workflows can only be tested using Run Dry Test.",
      },
      {
        q: "What happens when an execution fails, and how do I retry?",
        a: "Failed workflow runs appear in Monitoring with step-by-step logs. Click Retry on a failed or cancelled run to re-queue it.",
      },
      {
        q: "What happens when an approval expires?",
        a: "Expired approval requests can no longer be approved to resume execution. Re-run the request or workflow to generate a new approval.",
      },
    ],
  },
];
