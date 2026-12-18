import type { WorkflowNodeType } from "@/modules/workflows/definitions/workflow.types";
import type { ErrorCategory } from "@/modules/workflows/engine/error-classifier.service";

/**
 * Lifecycle statuses of a workflow execution.
 */
export type WorkflowExecutionStatus =
  | "pending"
  | "running"
  | "awaiting_approval"
  | "waiting_for_clarification"
  | "retrying"
  | "completed"
  | "failed"
  | "cancelled";

/**
 * Lifecycle statuses of an individual node execution.
 */
export type NodeExecutionStatus =
  | "pending"
  | "running"
  | "awaiting_approval"
  | "waiting_for_clarification"
  | "retrying"
  | "completed"
  | "failed"
  | "skipped";

/**
 * Error information captured during workflow execution.
 */
export interface WorkflowExecutionError {
  code: string;
  message: string;
  category?: ErrorCategory;
  nodeId?: string;
  recoverable: boolean;
  occurredAt: string;
}

/**
 * Runtime information for an individual node execution.
 */
export interface NodeExecutionRecord {
  nodeId: string;
  nodeType: WorkflowNodeType;
  status: NodeExecutionStatus;
  input?: unknown;
  output?: unknown;
  error?: WorkflowExecutionError;
  attempts: number;
  maxAttempts?: number;
  nextRetryAt?: string;
  lastErrorAt?: string;
  idempotencyKey?: string;
  durationMs?: number;
  startedAt?: string;
  completedAt?: string;
}

export type WorkflowLogLevel = "info" | "warn" | "error";

export type WorkflowLogEventType =
  | "execution_started"
  | "node_started"
  | "node_retrying"
  | "node_completed"
  | "node_failed"
  | "approval_requested"
  | "approval_resolved"
  | "execution_cancelled"
  | "execution_completed"
  | "execution_failed";

export interface WorkflowExecutionLogEntry {
  executionId: string;
  userId: string;
  nodeId?: string;
  nodeType?: WorkflowNodeType;
  eventType: WorkflowLogEventType;
  level: WorkflowLogLevel;
  message: string;
  errorCategory?: ErrorCategory;
  metadata?: Record<string, unknown>;
  durationMs?: number;
}

/**
 * Pending human approval during workflow execution.
 */
export type PendingWorkflowApproval =
  | {
      source: "action";
      approvalId: string;
      nodeId: string;
      toolCallId: string;
    }
  | {
      source: "ai_agent";
      approvalId: string;
      nodeId: string;
      toolCallId: string;
      threadId: string;
    }
| {
      source: "approval";
      approvalId: string;
      nodeId: string;
      toolCallId: string;
    };

/**
 * Complete runtime state of a workflow execution.
 */
export interface WorkflowExecutionState {
  executionId: string;
  workflowId: string;
  workflowVersion: number;
  userId: string;
  status: WorkflowExecutionStatus;

  currentNodeId: string | null;
  completedNodeIds: string[];

  nodeOutputs: Record<string, unknown>;
  nodeExecutions: NodeExecutionRecord[];

  pendingApproval: PendingWorkflowApproval | null;
  errors: WorkflowExecutionError[];
  lastError?: WorkflowExecutionError;

  startedAt: string | null;
  updatedAt: string;
  completedAt: string | null;
}