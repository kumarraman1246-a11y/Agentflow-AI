-- Add missing preview column to agent_tool_executions to match schema.prisma
ALTER TABLE "public"."agent_tool_executions" ADD COLUMN IF NOT EXISTS "preview" JSONB;
