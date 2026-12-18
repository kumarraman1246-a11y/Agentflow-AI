import type {
  AgentEvalCase,
  AgentEvalCaseResult,
  AgentEvalReport,
} from "./agent-eval.types";

export function defineAgentEvalCase<TInput, TExpected>(
  testCase: AgentEvalCase<TInput, TExpected>,
): AgentEvalCase<unknown, unknown> {
  return testCase as AgentEvalCase<unknown, unknown>;
}

/**
 * Executes a deterministic suite of agent evaluation cases and produces
 * an aggregated accuracy and latency report.
 */
export async function runAgentEvaluationSuite(
  cases: Array<AgentEvalCase<unknown, unknown>>,
): Promise<AgentEvalReport> {
  const results: AgentEvalCaseResult[] = [];

  for (const testCase of cases) {
    const startedAt = Date.now();
    try {
      const actual = await testCase.evaluate(testCase.input);
      const passed = testCase.assertMatch(actual, testCase.expected);
      results.push({
        id: testCase.id,
        name: testCase.name,
        category: testCase.category,
        passed,
        durationMs: Math.max(0, Date.now() - startedAt),
        ...(passed ? {} : { error: "Evaluation assertion returned false." }),
      });
    } catch (error) {
      results.push({
        id: testCase.id,
        name: testCase.name,
        category: testCase.category,
        passed: false,
        durationMs: Math.max(0, Date.now() - startedAt),
        error: error instanceof Error ? error.message : "Unknown eval error",
      });
    }
  }

  const totalCases = results.length;
  const passedCases = results.filter((r) => r.passed).length;
  const failedCases = totalCases - passedCases;
  const passRate = totalCases > 0 ? passedCases / totalCases : 0;
  const averageLatencyMs =
    totalCases > 0
      ? Math.round(
          results.reduce((sum, r) => sum + r.durationMs, 0) / totalCases,
        )
      : 0;

  return {
    totalCases,
    passedCases,
    failedCases,
    passRate,
    averageLatencyMs,
    results,
  };
}
