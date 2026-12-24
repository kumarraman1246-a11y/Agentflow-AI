import { expect, test } from "@playwright/test";
import { loginAsTester, trackRuntimeErrors } from "./helpers/auth";

test.describe("AI Chat & Workflow Tools", () => {
  test("AI Chat exposes workflow tools in dropdown and Run Workflow preset", async ({
    page,
  }) => {
    const tracker = trackRuntimeErrors(page);
    await loginAsTester(page);

    await page.goto("/dashboard/chat");
    await expect(page.getByText("AI Assistant")).toBeVisible();

    // Verify workflow tools appear in the Tool selector.
    const toolSelect = page.locator("#chat-tool-select");
    await expect(toolSelect.locator('option[value="workflow_list"]')).toHaveText(
      "Workflows: List",
    );
    await expect(
      toolSelect.locator('option[value="workflow_trigger"]'),
    ).toHaveText("Workflows: Run Workflow");

    // Verify Run Workflow preset chip populates the composer.
    const runWorkflowChip = page.getByRole("button", { name: "Run Workflow" });
    await expect(runWorkflowChip).toBeVisible();
    await runWorkflowChip.click();

    const composer = page.getByRole("textbox").last();
    await expect(composer).toHaveValue(/List my workflows or run/i);

    tracker.assertClean();
  });
});
