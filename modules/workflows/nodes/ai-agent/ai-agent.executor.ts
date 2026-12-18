
import type { WorkflowNode } from "@/modules/workflows/definitions/workflow.types";
import type { WorkflowExecutionContext } from "@/modules/workflows/execution/execution.context";
import type { WorkflowNodeExecutor } from "@/modules/workflows/execution/node-executor.types";
import type { NodeResult } from "@/modules/workflows/nodes/node.types";
import type { AgentStateType } from "@/modules/agents/state/agent-state";
import {
  AIAgentNodeInputSchema,
  AIAgentNodeOutputSchema,
} from "./ai-agent.schema";

import { streamAgentExecution } from "@/modules/agents/services/agent-graph.service";
import {
  extractTokenUsageFromMessages,
  recordModelUsage,
} from "@/modules/ai/services/model-usage.service";
import { classifyError } from "@/modules/workflows/engine/error-classifier.service";
import { withUser } from "@/lib/security/with-user";

type AIAgentWorkflowNode = Extract<WorkflowNode, { type: "ai_agent" }>;


export class AIAgentNodeExecutor
  implements WorkflowNodeExecutor<AIAgentWorkflowNode>
{
    

  readonly nodeType = "ai_agent" as const;

  async execute(
    node: AIAgentWorkflowNode,
    input: unknown,
    context: WorkflowExecutionContext,
  ): Promise<NodeResult> {
    const parsedInput = AIAgentNodeInputSchema.safeParse(input);

    if (!parsedInput.success) {
      return {
        status: "failed",
        error: {
          code: "INVALID_AI_AGENT_INPUT",
          message: parsedInput.error.message,
          recoverable: false,
        },
      };
    }
    const threadId = parsedInput.data.threadId;
    const hasVariables =
      parsedInput.data.variables !== undefined &&
      Object.keys(parsedInput.data.variables).length > 0;
    const userInstruction = hasVariables
      ? `${node.config.instruction.trim()}\n\nWorkflow Input Context:\n${JSON.stringify(parsedInput.data.variables, null, 2)}`
      : node.config.instruction;

    const startedAtMs = Date.now();

    try {
      let resolvedWorkspaceId: string | null =
        context.workspaceId ??
        (typeof parsedInput.data.variables?.workspaceId === "string"
          ? parsedInput.data.variables.workspaceId
          : null);

      if (!resolvedWorkspaceId) {
        resolvedWorkspaceId = await withUser(
          parsedInput.data.userId,
          async (tx) => {
            const member = await tx.workspace_members.findFirst({
              where: { user_id: parsedInput.data.userId },
              orderBy: { joined_at: "asc" },
              select: { workspace_id: true },
            });
            return member?.workspace_id ?? null;
          },
        ).catch(() => null);
      }

      let finalState: AgentStateType | undefined;

      for await (const event of streamAgentExecution({
        userId: parsedInput.data.userId,
        conversationId: parsedInput.data.conversationId,
        ...(resolvedWorkspaceId ? { workspaceId: resolvedWorkspaceId } : {}),
        userInstruction,
        threadId,
      })) {
        if (event.type === "done") {
          finalState = event.state;
        }
      }

      if (!finalState) {
        return {
          status: "failed",
          error: {
            code: "AI_AGENT_NO_FINAL_STATE",
            message: "The AI Agent did not return a final execution state.",
            recoverable: true,
          },
        };
      }

      const durationMs = Math.max(0, Date.now() - startedAtMs);
      const rawMessages = (finalState as unknown as { messages?: unknown[] })
        .messages;
      const tokenUsage = extractTokenUsageFromMessages(
        Array.isArray(rawMessages) ? rawMessages : [],
      );
      const modelName =
        (node.config as Record<string, unknown>).model &&
        typeof (node.config as Record<string, unknown>).model === "string"
          ? ((node.config as Record<string, unknown>).model as string)
          : "gemini";

      void recordModelUsage({
        userId: parsedInput.data.userId,
        conversationId: parsedInput.data.conversationId,
        executionId: context.executionId,
        nodeId: node.id,
        provider: "google",
        model: modelName,
        promptTokens: tokenUsage.promptTokens,
        completionTokens: tokenUsage.completionTokens,
        totalTokens: tokenUsage.totalTokens,
        durationMs,
        status: finalState.status === "failed" ? "error" : "success",
      });

      if (finalState.status === "awaiting_approval") {
        if (
          !finalState.pendingApprovalId ||
          !finalState.pendingToolCall
        ) {
          return {
            status: "failed",
            error: {
              code: "AI_AGENT_MISSING_APPROVAL",
              message: "The agent is awaiting approval but its approval details are missing.",
              recoverable: false,
            },
          };
        }

        return {
          status: "awaiting_approval",
          pendingApproval: {
            approvalId: finalState.pendingApprovalId,
            toolCallId: finalState.pendingToolCall.id,
            threadId,
          },
        };
      }

      if (finalState.status === "waiting_for_clarification") {
        return {
          status: "waiting_for_clarification",
          clarificationQuestion: finalState.finalResponse,
        };
      }

      const emailToolResult = [...(finalState.toolResults ?? [])]
        .reverse()
        .find(
          (r) =>
            r.toolName === "email_generator" &&
            r.success &&
            r.result &&
            typeof r.result === "object",
        )?.result as { subject?: unknown; body?: unknown } | undefined;

      let emailSubject =
        typeof emailToolResult?.subject === "string"
          ? emailToolResult.subject
          : undefined;
      let emailBody =
        typeof emailToolResult?.body === "string"
          ? emailToolResult.body
          : undefined;

      if (!emailBody && finalState.finalResponse.trim()) {
        const subjectMatch = finalState.finalResponse.match(
          /(?:\*{0,2}(?:Generated )?Email Subject\*{0,2}|Subject)\s*:\s*\*{0,2}\s*(.+)/i,
        );
        if (!emailSubject && subjectMatch?.[1]) {
          emailSubject = subjectMatch[1].trim();
        }

        const bodyMatch = finalState.finalResponse.match(
          /(?:\*{0,2}(?:Generated )?Email Body\*{0,2}|Body)\s*:\s*\*{0,2}\s*\n?([\s\S]+?)(?:\n\s*(?:#{1,6}\s|\*{0,2}(?:Tone|Limitations|Summary)\*{0,2}\s*:)|$)/i,
        );
        if (bodyMatch?.[1]?.trim()) {
          emailBody = bodyMatch[1].trim();
        }
      }

      const output = AIAgentNodeOutputSchema.safeParse({
        finalResponse: finalState.finalResponse,
        status: finalState.status,
        threadId,
        ...(emailSubject ? { emailSubject } : {}),
        ...(emailBody ? { emailBody } : {}),
      });

      if (!output.success) {
        return {
          status: "failed",
          error: {
            code: "INVALID_AI_AGENT_OUTPUT",
            message: output.error.message,
            recoverable: false,
          },
        };
      }

      if (finalState.status !== "completed") {
        return {
          status: "failed",
          output: output.data,
          error: {
            code: "AI_AGENT_EXECUTION_FAILED",
            message:
              finalState.finalResponse ||
              finalState.errors?.[0]?.message ||
              `The AI Agent finished with status "${finalState.status}".`,
            recoverable: false,
          },
        };
      }

      return {
        status: "completed",
        output: output.data,
      };
    } catch (error) {
      const durationMs = Math.max(0, Date.now() - startedAtMs);
      const classified = classifyError(error, "AI_AGENT_NODE_EXECUTION_FAILED");

      void recordModelUsage({
        userId: parsedInput.data.userId,
        conversationId: parsedInput.data.conversationId,
        executionId: context.executionId,
        nodeId: node.id,
        provider: "google",
        model: "gemini",
        durationMs,
        status: "error",
        errorCategory: classified.category,
      });

      return {
        status: "failed",
        error: {
          code: classified.code,
          message: classified.message,
          recoverable: classified.recoverable,
        },
      };
    }
  }
}

