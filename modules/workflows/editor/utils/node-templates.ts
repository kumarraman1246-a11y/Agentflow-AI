import type {
  WorkflowNode,
  WorkflowNodeType,
} from "@/modules/workflows/definitions/workflow.types";

export interface NodeTemplateDefinition {
  type: WorkflowNodeType;
  label: string;
  description: string;
  defaultName: string;
  defaultConfig: () => WorkflowNode["config"];
}

export interface BusinessToolOption {
  name: string;
  label: string;
  description: string;
  sampleArguments: Record<string, unknown>;
}

export const AVAILABLE_BUSINESS_TOOLS: BusinessToolOption[] = [
  {
    name: "customer_search",
    label: "Customer Search",
    description: "Search customers by name, email, or company.",
    sampleArguments: { query: "{{trigger.customerEmail}}" },
  },
  {
    name: "customer_creator",
    label: "Customer Creator",
    description: "Create a new customer record in your workspace.",
    sampleArguments: {
      name: "{{trigger.customerName}}",
      email: "{{trigger.customerEmail}}",
    },
  },
  {
    name: "customer_analyzer",
    label: "Customer Analyzer",
    description: "Analyze customer profile and recent tasks.",
    sampleArguments: { customerId: "{{trigger.customerId}}" },
  },
  {
    name: "email_generator",
    label: "Email Generator",
    description: "Generate a personalized customer email draft.",
    sampleArguments: {
      recipientName: "{{trigger.customerName}}",
      purpose: "Follow up on request",
    },
  },
  {
    name: "task_creator",
    label: "Task Creator",
    description: "Create a follow-up task in the workspace.",
    sampleArguments: {
      title: "Follow up with customer",
      priority: "medium",
      description: "{{previous.finalResponse}}",
    },
  },
  {
    name: "database_reader",
    label: "Database Reader",
    description: "Query workspace records safely (read-only).",
    sampleArguments: { entity: "customers", limit: 10 },
  },
  {
    name: "document_search",
    label: "Document Search",
    description: "Search indexed workspace documents via vector similarity.",
    sampleArguments: { workspaceId: "", query: "integration strategy", limit: 5 },
  },
  {
    name: "gmail_read_emails",
    label: "Gmail: Read Emails",
    description: "Read recent messages from your connected Gmail inbox.",
    sampleArguments: { maxResults: 3 },
  },
  {
    name: "gmail_send_email",
    label: "Gmail: Send Email",
    description: "Send an email via Gmail (requires human approval).",
    sampleArguments: {
      to: "",
      subject: "{{previous.emailSubject}}",
      body: "{{previous.emailBody}}",
    },
  },
  {
    name: "sheets_read_range",
    label: "Google Sheets: Read Range",
    description: "Read cell values from a connected Google Spreadsheet.",
    sampleArguments: { spreadsheetId: "", range: "Sheet1!A1:D10" },
  },
  {
    name: "sheets_append_row",
    label: "Google Sheets: Append Row",
    description: "Append a row to a Google Spreadsheet (requires approval).",
    sampleArguments: {
      spreadsheetId: "",
      range: "Sheet1!A:C",
      values: [["Value 1", "Value 2", "Value 3"]],
    },
  },
  {
    name: "sheets_update_range",
    label: "Google Sheets: Update Range",
    description: "Update cells in a Google Spreadsheet (requires approval).",
    sampleArguments: {
      spreadsheetId: "",
      range: "Sheet1!A1:B1",
      values: [["Updated 1", "Updated 2"]],
    },
  },
  {
    name: "slack_send_notification",
    label: "Slack: Send Notification",
    description: "Post a message to Slack (requires human approval).",
    sampleArguments: {
      channel: "#general",
      text: "{{previous.finalResponse}}",
    },
  },
  {
    name: "custom_rest_request",
    label: "Custom REST API Request",
    description: "Call your connected external HTTP/REST endpoint.",
    sampleArguments: { method: "GET", path: "/posts/1" },
  },
];

export const NODE_TEMPLATES: NodeTemplateDefinition[] = [
  {
    type: "trigger",
    label: "Trigger",
    description: "Starts workflow via manual, webhook, or event trigger.",
    defaultName: "Workflow Trigger",
    defaultConfig: () => ({
      triggerType: "manual",
    }),
  },
  {
    type: "ai_agent",
    label: "AI Agent",
    description: "Runs the LangGraph AI agent with custom instructions.",
    defaultName: "AI Agent",
    defaultConfig: () => ({
      instruction: "Analyze the incoming request and provide a concise response.",
      streamResponse: false,
    }),
  },
  {
    type: "condition",
    label: "Condition",
    description: "Evaluates rules and routes to True or False branch.",
    defaultName: "Condition",
    defaultConfig: () => ({
      logic: "and",
      rules: [
        {
          id: "rule-1",
          field: "amount",
          operator: "greater_than",
          value: 100,
        },
      ],
    }),
  },
  {
    type: "action",
    label: "Action",
    description: "Executes a registered business tool operation.",
    defaultName: "Business Action",
    defaultConfig: () => ({
      toolName: "task_creator",
      arguments: {
        title: "Follow-up task",
        priority: "medium",
      },
    }),
  },
  {
    type: "approval",
    label: "Approval",
    description: "Pauses execution until a human approves or rejects.",
    defaultName: "Human Approval",
    defaultConfig: () => ({
      title: "Approval Required",
      description: "Please review and approve this workflow step.",
    }),
  },
];

export function getNodeTemplate(type: WorkflowNodeType): NodeTemplateDefinition {
  const found = NODE_TEMPLATES.find((item) => item.type === type);
  if (!found) {
    throw new Error(`Unsupported workflow node type: ${type}`);
  }
  return found;
}
