import type { AgentTool } from "@/modules/agents/registry/tool.types";
import { initializeWorkflowExecution } from "@/modules/workflows/engine/workflow-execution.service";
import {
  createWorkflowExecutionRecord,
  getWorkflowDefinition,
  listWorkflowDefinitions,
} from "@/modules/workflows/persistence/workflow.repository";
import { enqueueWorkflowExecutionJob } from "@/modules/workflows/queue/workflow-execution.queue";

import {
  WorkflowTriggerInputSchema,
  WorkflowTriggerOutputSchema,
} from "./workflow-trigger.schema";

export const workflowTriggerTool: AgentTool<
  typeof WorkflowTriggerInputSchema,
  typeof WorkflowTriggerOutputSchema
> = {
  metadata: {
    name: "workflow_trigger",
    description:
      "Trigger an existing published workflow by workflowId or workflowName with optional JSON triggerInput, and return the executionId and monitoring link.",
    category: "workflows",
    tags: ["workflow", "trigger", "execute", "automation", "run"],
    riskLevel: "medium",
    requiredPermissions: ["workflows:execute"],
    requiresApproval: true,
  },

  inputSchema: WorkflowTriggerInputSchema,
  outputSchema: WorkflowTriggerOutputSchema,

  async execute(input, context) {
    let targetId = input.workflowId?.trim();

    if (!targetId && input.workflowName) {
      const candidates = await listWorkflowDefinitions({
        userId: context.userId,
        search: input.workflowName,
      });

      const exact = candidates.find(
        (wf) =>
          wf.name.toLowerCase() === input.workflowName!.trim().toLowerCase(),
      );
      const matched = exact ?? candidates[0];

      if (!matched) {
        throw new Error(
          `No workflow found matching "${input.workflowName}". Use workflow_list to inspect available workflows.`,
        );
      }

      targetId = matched.id;
    }

    if (!targetId) {
      throw new Error("Either workflowId or workflowName is required.");
    }

    const workflow = await getWorkflowDefinition(targetId, context.userId);
    if (!workflow) {
      throw new Error(`Workflow "${targetId}" was not found.`);
    }

    const normalizedTriggerInput = {
      payload: input.triggerInput ?? {},
      triggeredAt: new Date().toISOString(),
      source: "ai_chat",
    };

    const initialized = initializeWorkflowExecution({
      workflow,
      userId: context.userId,
      conversationId: context.conversationId,
      ...(context.threadId ? { threadId: context.threadId } : {}),
    });

    const contextWithWorkspace = {
      ...initialized.context,
      workspaceId: context.workspaceId ?? null,
    };

    await createWorkflowExecutionRecord({
      workflow: initialized.workflow,
      context: contextWithWorkspace,
      state: initialized.state,
      triggerInput: normalizedTriggerInput,
      workspaceId: context.workspaceId ?? null,
    });

    await enqueueWorkflowExecutionJob({
      executionId: initialized.state.executionId,
      workflowId: initialized.workflow.id,
      workflowVersion: initialized.workflow.version,
      userId: context.userId,
      conversationId: context.conversationId,
      triggerInput: normalizedTriggerInput,
    });

    return {
      executionId: initialized.state.executionId,
      workflowId: initialized.workflow.id,
      workflowName: initialized.workflow.name,
      status: initialized.state.status,
      monitoringUrl: `/executions/${initialized.state.executionId}`,
    };
  },
};
