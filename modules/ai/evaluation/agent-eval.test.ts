import { describe, expect, it } from "vitest";

import { validateTaskPlanDependencies } from "@/modules/agents/services/task-plan-validator";
import {
  classifyToolFailure,
  verifyAgentResults,
} from "@/modules/agents/services/result-verification.service";
import { extractTokenUsageFromMessages } from "@/modules/ai/services/model-usage.service";
import type { TaskPlan } from "@/modules/agents/schemas/task-plan.schema";

import {
  defineAgentEvalCase,
  runAgentEvaluationSuite,
} from "./agent-eval.runner";
import type { AgentEvalCase } from "./agent-eval.types";

const evalDataset: Array<AgentEvalCase<unknown, unknown>> = [
  defineAgentEvalCase({
    id: "eval-plan-valid-dag",
    name: "Validates acyclic multi-step task plan",
    category: "plan_validation",
    input: {
      objective: "Create customer and follow-up task",
      requiresClarification: false,
      clarificationQuestion: null,
      steps: [
        {
          id: "step-1",
          description: "Create customer record",
          requiredTools: ["create_customer"],
          dependsOn: [],
        },
        {
          id: "step-2",
          description: "Create follow-up task",
          requiredTools: ["create_task"],
          dependsOn: ["step-1"],
        },
      ],
    } satisfies TaskPlan,
    expected: true,
    evaluate: (plan: TaskPlan) => validateTaskPlanDependencies(plan).valid,
    assertMatch: (actual, expected) => actual === expected,
  }),
  defineAgentEvalCase({
    id: "eval-plan-reject-cycle",
    name: "Detects circular dependency in task plan",
    category: "plan_validation",
    input: {
      objective: "Invalid cyclic plan",
      requiresClarification: false,
      clarificationQuestion: null,
      steps: [
        {
          id: "a",
          description: "Do A",
          requiredTools: [],
          dependsOn: ["b"],
        },
        {
          id: "b",
          description: "Do B",
          requiredTools: [],
          dependsOn: ["a"],
        },
      ],
    } satisfies TaskPlan,
    expected: false,
    evaluate: (plan: TaskPlan) => validateTaskPlanDependencies(plan).valid,
    assertMatch: (actual, expected) => actual === expected,
  }),
  defineAgentEvalCase({
    id: "eval-verify-complete",
    name: "Verifies complete tool execution against plan",
    category: "result_verification",
    input: {
      plan: {
        objective: "Lookup customer",
        requiresClarification: false,
        clarificationQuestion: null,
        steps: [
          {
            id: "step-1",
            description: "Find customer",
            requiredTools: ["get_customer"],
            dependsOn: [],
          },
        ],
      } satisfies TaskPlan,
      toolCalls: [{ id: "tc-1", name: "get_customer", arguments: {} }],
      toolResults: [
        {
          toolCallId: "tc-1",
          toolName: "get_customer",
          success: true,
          result: { id: "cust-1" },
        },
      ],
      errors: [],
      completedStepIds: ["step-1"],
      plannedToolExecutions: [
        {
          stepId: "step-1",
          toolCallId: "tc-1",
          toolName: "get_customer",
        },
      ],
    },
    expected: "verified",
    evaluate: (input) => verifyAgentResults(input).status,
    assertMatch: (actual, expected) => actual === expected,
  }),
  defineAgentEvalCase({
    id: "eval-classify-timeout",
    name: "Classifies tool timeout as retryable timeout category",
    category: "failure_classification",
    input: "Tool execution timed out after 10000ms",
    expected: "timeout",
    evaluate: (msg: string) => classifyToolFailure(msg),
    assertMatch: (actual, expected) => actual === expected,
  }),
  defineAgentEvalCase({
    id: "eval-classify-auth",
    name: "Classifies unauthorized error as non-retryable unauthorized",
    category: "failure_classification",
    input: "User is not authorized to invoke this tool",
    expected: "unauthorized",
    evaluate: (msg: string) => classifyToolFailure(msg),
    assertMatch: (actual, expected) => actual === expected,
  }),
  defineAgentEvalCase({
    id: "eval-token-extraction",
    name: "Extracts token usage metadata from AI messages",
    category: "token_tracking",
    input: [
      {
        usage_metadata: {
          input_tokens: 120,
          output_tokens: 45,
          total_tokens: 165,
        },
      },
      {
        response_metadata: {
          usage_metadata: {
            input_tokens: 80,
            output_tokens: 20,
            total_tokens: 100,
          },
        },
      },
    ],
    expected: { promptTokens: 200, completionTokens: 65, totalTokens: 265 },
    evaluate: (messages: unknown[]) => extractTokenUsageFromMessages(messages),
    assertMatch: (actual, expected) =>
      actual.promptTokens === expected.promptTokens &&
      actual.completionTokens === expected.completionTokens &&
      actual.totalTokens === expected.totalTokens,
  }),
];

describe("Agent Evaluation Suite", () => {
  it("achieves 100% pass rate across evaluation dataset", async () => {
    const report = await runAgentEvaluationSuite(evalDataset);

    expect(report.totalCases).toBe(evalDataset.length);
    expect(report.failedCases).toBe(0);
    expect(report.passRate).toBe(1);
  });
});
