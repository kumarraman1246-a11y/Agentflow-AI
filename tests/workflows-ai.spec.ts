import { expect, test } from "@playwright/test";
import { loginAsTester, trackRuntimeErrors } from "./helpers/auth";

test.describe("Workflows & AI Workflow Generator", () => {
  test("Workflows page opens Generate with AI panel and example prompts", async ({
    page,
  }) => {
    const tracker = trackRuntimeErrors(page);
    await loginAsTester(page);

    await page.goto("/workflows");
    await expect(
      page.getByRole("heading", { name: "Workflows", level: 1 }),
    ).toBeVisible();

    await page.getByRole("button", { name: /Generate with AI/i }).click();
    await expect(
      page.getByRole("heading", { name: /Generate Workflow with AI/i }),
    ).toBeVisible();

    const exampleChip = page.getByRole("button", {
      name: /Webhook lead intake/i,
    });
    await expect(exampleChip).toBeVisible();
    await exampleChip.click();

    const textarea = page.locator("textarea");
    await expect(textarea).toHaveValue(/Webhook lead intake/i);

    tracker.assertClean();
  });

  test("Creating a workflow opens editor with Generate with AI, Test, History, and Save", async ({
    page,
  }) => {
    const tracker = trackRuntimeErrors(page);
    await loginAsTester(page);

    await page.goto("/workflows");
    await expect(
      page.getByRole("heading", { name: "Workflows", level: 1 }),
    ).toBeVisible();
    await page.getByRole("button", { name: /New Workflow/i }).click();
    await expect(page).toHaveURL(/\/workflows\/wf-/, { timeout: 15000 });

    await expect(
      page.getByRole("button", { name: /Generate with AI/i }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /History/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Save$/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Test$/i })).toBeVisible();

    // Open and close the in-editor AI generator modal.
    await page.getByRole("button", { name: /Generate with AI/i }).click();
    await expect(
      page.getByRole("heading", { name: /Generate Workflow with AI/i }),
    ).toBeVisible();
    await page.getByRole("button", { name: /^Cancel$/i }).click();

    tracker.assertClean();
  });
});
