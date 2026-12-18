import { describe, expect, it } from "vitest";
import { WorkflowDefinitionSchema } from "./workflow.schema";
import { WORKFLOW_TEMPLATES } from "./workflow-templates";

describe("WORKFLOW_TEMPLATES", () => {
  it("produces valid WorkflowDefinitions for every starter template", () => {
    expect(WORKFLOW_TEMPLATES.length).toBeGreaterThanOrEqual(3);

    for (const template of WORKFLOW_TEMPLATES) {
      const built = template.build(`wf-test-${template.id}`);
      const parsed = WorkflowDefinitionSchema.safeParse(built);
      expect(parsed.success).toBe(true);
    }
  });
});
