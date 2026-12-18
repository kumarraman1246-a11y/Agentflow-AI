import type { WorkflowDefinition } from "@/modules/workflows/definitions/workflow.types";
import type { WorkflowExecutionContext } from "@/modules/workflows/execution/execution.context";
import type {
  NodeExecutionRecord,
  WorkflowExecutionLogEntry,
  WorkflowExecutionState,
} from "@/modules/workflows/execution/execution.types";

/**
 * Callback invoked whenever workflow or node execution state changes.
 */
export type WorkflowProgressCallback = (
  state: WorkflowExecutionState,
  latestNode?: NodeExecutionRecord,
) => Promise<void> | void;

/**
 * Callback invoked to persist immutable step-by-step execution log events.
 */
export type WorkflowLogCallback = (
  entry: WorkflowExecutionLogEntry,
) => Promise<void> | void;

/**
 * Input required to start a workflow execution.
 */
export interface StartWorkflowExecutionInput {
  workflow: WorkflowDefinition;
  state: WorkflowExecutionState;
  context: WorkflowExecutionContext;
  triggerInput: unknown;
  onProgress?: WorkflowProgressCallback;
  onLog?: WorkflowLogCallback;
}

/**
 * Input required to resume a paused workflow execution.
 */
export interface ResumeWorkflowExecutionInput {
  workflow: WorkflowDefinition;
  state: WorkflowExecutionState;
  context: WorkflowExecutionContext;
  approvalId: string;
  onProgress?: WorkflowProgressCallback;
  onLog?: WorkflowLogCallback;
}

/**
 * Input required to recover an interrupted or retrying workflow execution.
 */
export interface RecoverWorkflowExecutionInput {
  workflow: WorkflowDefinition;
  state: WorkflowExecutionState;
  context: WorkflowExecutionContext;
  triggerInput?: unknown;
  onProgress?: WorkflowProgressCallback;
  onLog?: WorkflowLogCallback;
}

/**
 * Common contract for the workflow execution engine.
 */
export interface WorkflowExecutionEngine {
  /**
   * Start executing a workflow.
   */
  start(
    input: StartWorkflowExecutionInput,
  ): Promise<WorkflowExecutionState>;

  /**
   * Resume execution after a pending approval is resolved.
   */
  resume(
    input: ResumeWorkflowExecutionInput,
  ): Promise<WorkflowExecutionState>;

  /**
   * Recover and continue an interrupted or retrying workflow execution.
   */
  recover(
    input: RecoverWorkflowExecutionInput,
  ): Promise<WorkflowExecutionState>;

  /**
   * Cancel an active workflow execution.
   */
  cancel(
    state: WorkflowExecutionState,
  ): Promise<WorkflowExecutionState>;
}