import type { WorkflowDefinition } from "./workflow.types";

export interface WorkflowTemplateDescriptor {
  id: string;
  title: string;
  description: string;
  category: string;
  recommendedTrigger: "manual" | "webhook" | "cron";
  recommendedCron?: string;
  build: (workflowId: string) => WorkflowDefinition;
}

export const WORKFLOW_TEMPLATES: WorkflowTemplateDescriptor[] = [
  {
    id: "lead-intake-alert",
    title: "Lead Intake & Discord Alert",
    description:
      "Receive incoming lead JSON via Webhook, summarize and qualify with AI, and post an alert to Discord.",
    category: "Sales & CRM",
    recommendedTrigger: "webhook",
    build: (workflowId) => ({
      id: workflowId,
      name: "Lead Intake & Discord Alert",
      description:
        "Qualify incoming webhook leads with AI and send a Discord alert.",
      version: 1,
      status: "draft",
      settings: {},
      nodes: [
        {
          id: "trigger-1",
          name: "Webhook Lead Trigger",
          type: "trigger",
          position: { x: 100, y: 120 },
          config: {
            triggerType: "webhook",
            webhookPath: `/api/webhooks/workflows/${workflowId}`,
          },
        },
        {
          id: "ai-1",
          name: "Qualify Lead",
          type: "ai_agent",
          position: { x: 380, y: 120 },
          config: {
            instruction:
              "Summarize the incoming lead payload and rate urgency (Low, Medium, High) in 2 concise bullet points. Output ONLY the 2 bullet points—do not include Workspace ID, Trigger Event, or internal metadata.",
            streamResponse: false,
          },
        },
        {
          id: "action-1",
          name: "Notify Discord",
          type: "action",
          position: { x: 660, y: 120 },
          config: {
            toolName: "discord_send_message",
            arguments: {
              content: "**New Qualified Lead**\n{{previous.finalResponse}}",
            },
          },
        },
      ],
      edges: [
        { id: "e1", source: "trigger-1", target: "ai-1" },
        { id: "e2", source: "ai-1", target: "action-1" },
      ],
    }),
  },
  {
    id: "daily-rss-digest",
    title: "Daily Web / RSS Digest",
    description:
      "Fetch a public RSS feed or webpage on a Cron schedule, summarize top stories with AI, and send to Telegram.",
    category: "Research & Alerts",
    recommendedTrigger: "cron",
    recommendedCron: "0 9 * * *",
    build: (workflowId) => ({
      id: workflowId,
      name: "Daily Web / RSS Digest",
      description: "Fetch RSS headlines, summarize with AI, and send to Telegram.",
      version: 1,
      status: "draft",
      settings: {},
      nodes: [
        {
          id: "trigger-1",
          name: "Daily Schedule Trigger",
          type: "trigger",
          position: { x: 100, y: 120 },
          config: { triggerType: "manual" },
        },
        {
          id: "action-fetch",
          name: "Fetch Hacker News RSS",
          type: "action",
          position: { x: 360, y: 120 },
          config: {
            toolName: "web_fetch",
            arguments: {
              url: "https://hnrss.org/frontpage",
              maxChars: 5000,
            },
          },
        },
        {
          id: "ai-1",
          name: "Summarize Top Stories",
          type: "ai_agent",
          position: { x: 620, y: 120 },
          config: {
            instruction:
              "Summarize the top 5 stories from the fetched RSS feed into a crisp morning digest.",
            streamResponse: false,
          },
        },
        {
          id: "action-notify",
          name: "Send Telegram Digest",
          type: "action",
          position: { x: 880, y: 120 },
          config: {
            toolName: "telegram_send_message",
            arguments: {
              text: "{{previous.finalResponse}}",
            },
          },
        },
      ],
      edges: [
        { id: "e1", source: "trigger-1", target: "action-fetch" },
        { id: "e2", source: "action-fetch", target: "ai-1" },
        { id: "e3", source: "ai-1", target: "action-notify" },
      ],
    }),
  },
  {
    id: "support-triage",
    title: "Customer Support Triage",
    description:
      "Analyze incoming support text, check priority conditions, and route high-priority items to a follow-up task.",
    category: "Operations",
    recommendedTrigger: "manual",
    build: (workflowId) => ({
      id: workflowId,
      name: "Customer Support Triage",
      description: "Triage customer requests and create follow-up tasks.",
      version: 1,
      status: "draft",
      settings: {},
      nodes: [
        {
          id: "trigger-1",
          name: "Support Intake",
          type: "trigger",
          position: { x: 100, y: 140 },
          config: { triggerType: "manual" },
        },
        {
          id: "ai-1",
          name: "Analyze Ticket",
          type: "ai_agent",
          position: { x: 380, y: 140 },
          config: {
            instruction:
              "Analyze the customer request, identify the core issue, and state whether priority is HIGH or NORMAL.",
            streamResponse: false,
          },
        },
        {
          id: "cond-1",
          name: "Is High Priority?",
          type: "condition",
          position: { x: 660, y: 140 },
          config: {
            logic: "and",
            rules: [
              {
                id: "r1",
                field: "previous.finalResponse",
                operator: "contains",
                value: "HIGH",
              },
            ],
          },
        },
        {
          id: "action-1",
          name: "Create Urgent Task",
          type: "action",
          position: { x: 940, y: 80 },
          config: {
            toolName: "task_creator",
            arguments: {
              title: "Urgent Support Follow-up",
              priority: "high",
            },
          },
        },
      ],
      edges: [
        { id: "e1", source: "trigger-1", target: "ai-1" },
        { id: "e2", source: "ai-1", target: "cond-1" },
        {
          id: "e3",
          source: "cond-1",
          target: "action-1",
          sourceHandle: "true",
        },
      ],
    }),
  },
];
