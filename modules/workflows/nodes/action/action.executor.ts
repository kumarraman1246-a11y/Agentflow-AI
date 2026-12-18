
import { createHash } from "node:crypto";

import type { WorkflowNode } from "@/modules/workflows/definitions/workflow.types";
import type { WorkflowExecutionContext } from "@/modules/workflows/execution/execution.context";
import type { WorkflowNodeExecutor } from "@/modules/workflows/execution/node-executor.types";
import type { NodeResult } from "@/modules/workflows/nodes/node.types";

import { executeAgentTool } from "@/modules/agents/services/tool-execution.service";
import { createToolApproval } from "@/modules/agents/services/tool-approval.service";
import { registerBusinessTools } from "@/modules/agents/registry/register-business-tools";
import { toolRegistry } from "@/modules/agents/registry/tool-registry";
import { withUser } from "@/lib/security/with-user";

import {
  ActionNodeInputSchema,
  ActionNodeOutputSchema,
} from "./action.schema";
import type { ActionNodeInput, ActionNodeOutput } from "./action.types";

type ActionWorkflowNode = Extract<WorkflowNode, { type: "action" }>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

export class ActionNodeExecutor
  implements
    WorkflowNodeExecutor<
      ActionWorkflowNode,
      ActionNodeInput,
      ActionNodeOutput
    >
{
  readonly nodeType = "action" as const;

  async execute(
    node: ActionWorkflowNode,
    input: ActionNodeInput,
    context: WorkflowExecutionContext,
  ): Promise<NodeResult<ActionNodeOutput>> {
    try {
      const parsedInput = ActionNodeInputSchema.safeParse(input);

      if (!parsedInput.success) {
        return {
          status: "failed",
          error: {
            code: "INVALID_ACTION_INPUT",
            message: parsedInput.error.message,
            recoverable: false,
          },
        };
      }

      const data = parsedInput.data;

      if (Boolean(data.approvalId) !== Boolean(data.toolCallId)) {
        return {
          status: "failed",
          error: {
            code: "INVALID_APPROVAL_RESUME",
            message:
              "Approval ID and original tool call ID must be provided together.",
            recoverable: false,
          },
        };
      }

      const {
        userId,
        conversationId,
        threadId,
        approvalId,
        toolCallId,
        ...mappedFields
      } = data;

      const {
        arguments: mappedArgumentsObject,
        ...flatMappedArguments
      } = mappedFields;

      const resolvedArguments = {
        ...node.config.arguments,
        ...(isRecord(mappedArgumentsObject)
          ? mappedArgumentsObject
          : {}),
        ...flatMappedArguments,
      };

      registerBusinessTools();

      const tool = toolRegistry.get(node.config.toolName);
      const metadata = tool.metadata;

      let resolvedWorkspaceId: string | null =
        context.workspaceId ??
        (typeof resolvedArguments.workspaceId === "string" &&
        resolvedArguments.workspaceId.trim().length > 0
          ? resolvedArguments.workspaceId
          : null);

      if (!resolvedWorkspaceId) {
        resolvedWorkspaceId = await withUser(userId, async (tx) => {
          const member = await tx.workspace_members.findFirst({
            where: { user_id: userId },
            orderBy: { joined_at: "asc" },
            select: { workspace_id: true },
          });
          return member?.workspace_id ?? null;
        }).catch(() => null);
      }

      const toolExecutionContext = {
        userId,
        conversationId,
        ...(resolvedWorkspaceId ? { workspaceId: resolvedWorkspaceId } : {}),
        threadId: threadId ?? context.threadId,
      };

      const deterministicToolCallId = createHash("sha256")
        .update(`${context.executionId}:${node.id}:${metadata.name}`)
        .digest("hex");

      const toolCall = {
        id: toolCallId ?? deterministicToolCallId,
        name: metadata.name,
        arguments: resolvedArguments,
      };

      if (metadata.requiresApproval && !approvalId) {
        if (toolCallId) {
          return {
            status: "failed",
            error: {
              code: "INVALID_APPROVAL_RESUME",
              message:
                "A tool call ID cannot be reused without its approval ID.",
              recoverable: false,
            },
          };
        }

        const approval = await createToolApproval(
          toolCall,
          metadata,
          toolExecutionContext,
        );

        return {
          status: "awaiting_approval",
          pendingApproval: {
            approvalId: approval.id,
            toolCallId: toolCall.id,
          },
        };
      }

      const result = await executeAgentTool(
        toolCall,
        toolExecutionContext,
        {
          approvalId,
          timeoutMs: node.config.timeoutMs,
        },
      );

      if (!result.success) {
        return {
          status: "failed",
          error: {
            code: "ACTION_TOOL_EXECUTION_FAILED",
            message: result.error ?? "Action tool execution failed.",
            recoverable: false,
          },
        };
      }

      const output = ActionNodeOutputSchema.parse({
        toolCallId: result.toolCallId,
        toolName: result.toolName,
        success: true,
        result: result.result,
      });

      return {
        status: "completed",
        output,
      };
    } catch (error) {
      return {
        status: "failed",
        error: {
          code: "ACTION_NODE_EXECUTION_FAILED",
          message:
            error instanceof Error
              ? error.message
              : "Action node execution failed.",
          recoverable: true,
        },
      };
    }
  }
}
