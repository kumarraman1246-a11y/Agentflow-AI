import { z } from "zod";

export const CustomerCreatorInputSchema = z.object({
  workspaceId: z.string().uuid(),
  name: z.string().trim().min(1, "Customer name is required.").max(150),
  email: z.string().trim().email("Must be a valid email address.").max(255).optional(),
  phone: z.string().trim().max(20).optional(),
  company: z.string().trim().max(150).optional(),
  notes: z.string().trim().max(5000).optional(),
});

export const CustomerCreatorOutputSchema = z.object({
  id: z.string().uuid(),
  workspaceId: z.string().uuid(),
  name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  company: z.string().nullable(),
  notes: z.string().nullable(),
  createdAt: z.date(),
});

export type CustomerCreatorInput = z.infer<typeof CustomerCreatorInputSchema>;
export type CustomerCreatorOutput = z.infer<typeof CustomerCreatorOutputSchema>;
