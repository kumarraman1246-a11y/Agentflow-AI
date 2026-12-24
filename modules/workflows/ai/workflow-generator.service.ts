import "server-only";

import { z } from "zod";
import { registerBusinessTools } from "@/modules/agents/registry/register-business-tools";
import { toolRegistry } from "@/modules/agents/registry/tool-registry";
import { generateAIResponse } from "@/modules/ai/services/ai.service";
import { validateWorkflowDefinition } from "@/modules/workflows/definitions/workflow-validation";
import type { WorkflowDefinition } from "@/modules/workflows/definitions/workflow.types";
import { layoutWorkflowNodes } from "@/modules/workflows/editor/utils/auto-layout";

export interface GenerateWorkflowInput {
  prompt: string;
  workflowId?: string;
}

export interface GeneratedWorkflowResult {
  workflow: WorkflowDefinition;
  recommendedTrigger: "manual" | "webhook" | "cron";
  recommendedCron?: string;
}

const RecommendedTriggerSchema = z.enum(["manual", "webhook", "cron"]);

const RawGeneratedWorkflowSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).optional(),
  recommendedTrigger: RecommendedTriggerSchema.default("manual"),
  recommendedCron: z.string().trim().min(1).max(100).optional(),
  nodes: z.array(z.record(z.string(), z.unknown())).min(1),
  edges: z.array(z.record(z.string(), z.unknown())).default([]),
});

function buildToolCatalogSummary(): string {
  registerBusinessTools();
  const tools = toolRegistry.getAll();

  return tools
    .map((tool) => {
      const shape =
        "shape" in tool.inputSchema &&
        typeof tool.inputSchema.shape === "object" &&
        tool.inputSchema.shape !== null
          ? Object.keys(tool.inputSchema.shape as Record<string, unknown>)
          : [];
      const argsSummary = shape.length > 0 ? shape.join(", ") : "none";
      return `- ${tool.metadata.name}: ${tool.metadata.description} (args: ${argsSummary})`;
    })
    .join("\n");
}

function buildGeneratorSystemPrompt(toolCatalog: string, workflowId: string): string {
  return [
    "You are an expert AgentFlow AI workflow architect.",
    "Convert the user's plain-English automation request into a valid JSON workflow definition.",
    "Output ONLY valid JSON matching the exact structure below—no markdown fences, no commentary.",
    "",
    "Top-level JSON shape:",
    "{",
    '  "name": "Short workflow name",',
    '  "description": "One-sentence summary",',
    '  "recommendedTrigger": "manual" | "webhook" | "cron",',
    '  "recommendedCron": "0 9 * * *" (only if recommendedTrigger is "cron"),',
    '  "nodes": [ ... ],',
    '  "edges": [ ... ]',
    "}",
    "",
    "Supported node types and strict config shapes:",
    '1. "trigger":',
    '   { "id": "trigger-1", "name": "...", "type": "trigger", "config": { "triggerType": "manual" | "webhook" | "event" } }',
    `   - If triggerType is "webhook", include "webhookPath": "/api/webhooks/workflows/${workflowId}" (do NOT include webhookPath for manual/event).`,
    '   - For cron/scheduled requests, set trigger.config.triggerType to "manual" and set top-level "recommendedTrigger": "cron" + "recommendedCron".',
    '2. "ai_agent":',
    '   { "id": "ai-1", "name": "...", "type": "ai_agent", "config": { "instruction": "...", "streamResponse": false } }',
    '3. "action":',
    '   { "id": "action-1", "name": "...", "type": "action", "config": { "toolName": "<exact tool name>", "arguments": { ... } } }',
    '   - Use "{{trigger.*}}", "{{previous.finalResponse}}", or "{{nodes.<nodeId>.finalResponse}}" (e.g. "{{nodes.ai-1.finalResponse}}") inside arguments. NEVER write "{{ai-1.finalResponse}}" without the "nodes." prefix.',
    '4. "condition":',
    '   { "id": "cond-1", "name": "...", "type": "condition", "config": { "logic": "and" | "or", "rules": [{ "id": "rule-1", "field": "previous.finalResponse", "operator": "contains", "value": "High" }] } }',
    '   - Allowed operators: equals, not_equals, greater_than, greater_than_or_equal, less_than, less_than_or_equal, contains, not_contains, exists, not_exists, in, not_in.',
    '   - Outgoing edges from a condition node MUST specify "sourceHandle": "true" or "sourceHandle": "false".',
    '5. "approval":',
    '   { "id": "approval-1", "name": "...", "type": "approval", "config": { "title": "...", "description": "..." } }',
    "",
    "Edge shape:",
    '{ "id": "e1", "source": "trigger-1", "target": "ai-1" }',
    "",
    "Available action toolName values (ONLY use tools from this list):",
    toolCatalog,
    "",
    "Rules:",
    "- Always start with exactly 1 trigger node.",
    "- Every node after the trigger must be reachable from the trigger.",
    "- Never create cycles or self-loops.",
  ].join("\n");
}

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  return JSON.parse(candidate);
}

function rewriteNodeIdReferencesInValue(
  value: unknown,
  nodeIds: Set<string>,
): unknown {
  if (typeof value === "string") {
    return value.replace(/{{\s*([^{}]+?)\s*}}/g, (full, rawRef: string) => {
      const ref = rawRef.trim();
      const dotIdx = ref.indexOf(".");
      if (dotIdx === -1) return full;

      const root = ref.slice(0, dotIdx);
      if (
        root !== "trigger" &&
        root !== "previous" &&
        root !== "nodes" &&
        root !== "variables" &&
        root !== "output" &&
        nodeIds.has(root)
      ) {
        return `{{nodes.${ref}}}`;
      }
      return full;
    });
  }

  if (Array.isArray(value)) {
    return value.map((item) => rewriteNodeIdReferencesInValue(item, nodeIds));
  }

  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = rewriteNodeIdReferencesInValue(v, nodeIds);
    }
    return out;
  }

  return value;
}

function normalizeToDefinition(
  raw: z.infer<typeof RawGeneratedWorkflowSchema>,
  workflowId: string,
): WorkflowDefinition {
  const nodes = raw.nodes as WorkflowDefinition["nodes"];
  const nodeIds = new Set(nodes.map((n) => n.id));
  const normalizedNodes = nodes.map((node) => {
    if (node.type === "action") {
      return {
        ...node,
        config: {
          ...node.config,
          arguments: rewriteNodeIdReferencesInValue(
            node.config.arguments ?? {},
            nodeIds,
          ) as Record<string, unknown>,
        },
        ...(node.inputMapping
          ? {
              inputMapping: rewriteNodeIdReferencesInValue(
                node.inputMapping,
                nodeIds,
              ) as Record<string, unknown>,
            }
          : {}),
      };
    }

    if (node.inputMapping) {
      return {
        ...node,
        inputMapping: rewriteNodeIdReferencesInValue(
          node.inputMapping,
          nodeIds,
        ) as Record<string, unknown>,
      };
    }

    return node;
  }) as WorkflowDefinition["nodes"];

  return {
    id: workflowId,
    name: raw.name,
    description: raw.description,
    version: 1,
    status: "draft",
    settings: {},
    nodes: normalizedNodes,
    edges: raw.edges as WorkflowDefinition["edges"],
  };
}

/**
 * Generates a validated, auto-laid-out WorkflowDefinition from natural language.
 */
export async function generateWorkflowFromPrompt(
  input: GenerateWorkflowInput,
): Promise<GeneratedWorkflowResult> {
  const prompt = input.prompt.trim();
  if (!prompt) {
    throw new Error("Workflow description prompt is required.");
  }

  const workflowId = input.workflowId?.trim() || `wf-${crypto.randomUUID().slice(0, 8)}`;
  const toolCatalog = buildToolCatalogSummary();
  const systemInstruction = buildGeneratorSystemPrompt(toolCatalog, workflowId);

  const firstPass = await generateAIResponse({
    prompt: `Build a workflow for this request:\n${prompt}`,
    systemInstruction,
    responseFormat: "json",
    temperature: 0.2,
  });

  let parsedRaw = RawGeneratedWorkflowSchema.parse(extractJsonObject(firstPass.content));
  let candidate = normalizeToDefinition(parsedRaw, workflowId);
  let validation = validateWorkflowDefinition(candidate);

  // If the first pass has schema or graph errors, run one targeted repair pass.
  if (!validation.valid) {
    const errorList = validation.errors
      .map((err) => `- ${err.message}${err.nodeId ? ` (node: ${err.nodeId})` : ""}`)
      .join("\n");

    const repairPass = await generateAIResponse({
      prompt: [
        `Original user request: ${prompt}`,
        "",
        "Your previous JSON workflow had these validation errors:",
        errorList,
        "",
        "Previous JSON:",
        JSON.stringify(parsedRaw),
        "",
        "Fix all validation errors and return ONLY the corrected JSON.",
      ].join("\n"),
      systemInstruction,
      responseFormat: "json",
      temperature: 0.1,
    });

    parsedRaw = RawGeneratedWorkflowSchema.parse(extractJsonObject(repairPass.content));
    candidate = normalizeToDefinition(parsedRaw, workflowId);
    validation = validateWorkflowDefinition(candidate);

    if (!validation.valid) {
      throw new Error(
        `Generated workflow failed validation: ${validation.errors.map((e) => e.message).join("; ")}`,
      );
    }
  }

  const laidOut = layoutWorkflowNodes(candidate);

  return {
    workflow: laidOut,
    recommendedTrigger: parsedRaw.recommendedTrigger,
    recommendedCron:
      parsedRaw.recommendedTrigger === "cron" ? parsedRaw.recommendedCron : undefined,
  };
}
