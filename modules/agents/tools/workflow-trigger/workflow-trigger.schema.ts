import { z } from "zod";

export const WorkflowTriggerInputSchema = z
  .object({
    workspaceId: z.string().trim().min(1).optional(),
    workflowId: z.string().trim().min(1).max(128).optional(),
    workflowName: z.string().trim().min(1).max(200).optional(),
    triggerInput: z.record(z.string(), z.unknown()).default({}),
  })
  .refine(
    (data) => Boolean(data.workflowId || data.workflowName),
    "Either workflowId or workflowName is required.",
  );

export const WorkflowTriggerOutputSchema = z.object({
  executionId: z.string(),
  workflowId: z.string(),
  workflowName: z.string(),
  status: z.string(),
  monitoringUrl: z.string(),
}).strict();
