
import { PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});

const existing = globalForPrisma.prisma;

export const prisma =
  existing &&
  "agent_personas" in existing &&
  "workflow_versions" in existing &&
  "api_keys" in existing &&
  "webhook_logs" in existing &&
  "audit_logs" in existing
    ? existing
    : new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
