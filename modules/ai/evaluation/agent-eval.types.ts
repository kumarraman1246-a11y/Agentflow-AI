export interface AgentEvalCase<TInput = unknown, TExpected = unknown> {
  id: string;
  name: string;
  category:
    | "plan_validation"
    | "result_verification"
    | "failure_classification"
    | "token_tracking";
  input: TInput;
  expected: TExpected;
  evaluate: (input: TInput) => Promise<TExpected> | TExpected;
  assertMatch: (actual: TExpected, expected: TExpected) => boolean;
}

export interface AgentEvalCaseResult {
  id: string;
  name: string;
  category: AgentEvalCase["category"];
  passed: boolean;
  durationMs: number;
  error?: string;
}

export interface AgentEvalReport {
  totalCases: number;
  passedCases: number;
  failedCases: number;
  passRate: number;
  averageLatencyMs: number;
  results: AgentEvalCaseResult[];
}
