import { withUser } from "@/lib/security/with-user";
import type { AgentTool } from "@/modules/agents/registry/tool.types";

import {
  CustomerCreatorInputSchema,
  CustomerCreatorOutputSchema,
} from "./customer-creator.schema";

export const customerCreatorTool: AgentTool<
  typeof CustomerCreatorInputSchema,
  typeof CustomerCreatorOutputSchema
> = {
  metadata: {
    name: "customer_creator",
    description:
      "Create a new customer record (name, email, phone, company, notes) in an authorized workspace.",
    category: "customers",
    tags: ["customer", "create", "crm", "database", "business"],
    riskLevel: "low",
    requiredPermissions: ["customers:create"],
    requiresApproval: false,
  },

  inputSchema: CustomerCreatorInputSchema,
  outputSchema: CustomerCreatorOutputSchema,

  async execute(input, context) {
    return withUser(context.userId, async (tx) => {
      const customer = await tx.customers.create({
        data: {
          workspace_id: input.workspaceId,
          created_by: context.userId,
          name: input.name,
          email: input.email ?? null,
          phone: input.phone ?? null,
          company: input.company ?? null,
          notes: input.notes ?? null,
        },
        select: {
          id: true,
          workspace_id: true,
          name: true,
          email: true,
          phone: true,
          company: true,
          notes: true,
          created_at: true,
        },
      });

      return {
        id: customer.id,
        workspaceId: customer.workspace_id,
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        company: customer.company,
        notes: customer.notes,
        createdAt: customer.created_at,
      };
    });
  },
};
