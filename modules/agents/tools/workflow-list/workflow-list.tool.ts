import type { AgentTool } from "@/modules/agents/registry/tool.types";
import { listWorkflowDefinitions } from "@/modules/workflows/persistence/workflow.repository";

import {
  WorkflowListInputSchema,
  WorkflowListOutputSchema,
} from "./workflow-list.schema";

export const workflowListTool: AgentTool<
  typeof WorkflowListInputSchema,
  typeof WorkflowListOutputSchema
> = {
  metadata: {
    name: "workflow_list",
    description:
      "List the user's saved automation workflows, optionally filtered by status or name search.",
    category: "workflows",
    tags: ["workflow", "list", "automation", "search"],
    riskLevel: "low",
    requiredPermissions: ["workflows:read"],
    requiresApproval: false,
  },

  inputSchema: WorkflowListInputSchema,
  outputSchema: WorkflowListOutputSchema,

  async execute(input, context) {
    const all = await listWorkflowDefinitions({
      userId: context.userId,
      status: input.status,
      search: input.search,
    });

    const sliced = all.slice(0, input.limit);

    return {
      workflows: sliced.map((wf) => ({
        id: wf.id,
        name: wf.name,
        description: wf.description ?? null,
        status: wf.status,
        triggerType: wf.triggerType,
        version: wf.version,
        nodeCount: wf.nodeCount,
      })),
      total: all.length,
    };
  },
};
