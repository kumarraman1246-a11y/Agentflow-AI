import { z } from "zod";

export const WorkflowListInputSchema = z.object({
  workspaceId: z.string().trim().min(1).optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
  search: z.string().trim().max(200).optional(),
  limit: z.number().int().min(1).max(50).default(20),
});

export const WorkflowListOutputSchema = z.object({
  workflows: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      description: z.string().nullable().optional(),
      status: z.enum(["draft", "published", "archived"]),
      triggerType: z.string(),
      version: z.number().int().positive(),
      nodeCount: z.number().int().nonnegative(),
    }),
  ),
  total: z.number().int().nonnegative(),
}).strict();
