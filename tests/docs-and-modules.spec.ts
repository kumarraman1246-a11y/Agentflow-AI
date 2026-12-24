import { expect, test } from "@playwright/test";
import { loginAsTester, trackRuntimeErrors } from "./helpers/auth";

test.describe("Documentation & Core Workspace Modules", () => {
  test("Docs page includes AI Workflow Generator, Workflow tools, and Operations sections", async ({
    page,
  }) => {
    const tracker = trackRuntimeErrors(page);
    await loginAsTester(page);

    await page.goto("/docs");
    await expect(page.getByText("AI Workflow Generator").first()).toBeVisible();

    await page.getByRole("button", { name: /5\. Business Tools Guide/i }).click();
    await expect(page.getByText("Workflow List").first()).toBeVisible();
    await expect(page.getByText("Workflow Trigger").first()).toBeVisible();

    await page
      .getByRole("button", { name: /10\. Tasks, Developer API, Billing & Governance/i })
      .click();
    await expect(page.getByText("Tasks Management").first()).toBeVisible();

    tracker.assertClean();
  });

  const moduleRoutes = [
    "/customers",
    "/tasks",
    "/agents",
    "/executions",
    "/documents",
    "/integrations",
    "/approvals",
    "/developer",
    "/billing",
    "/audit-logs",
    "/settings",
  ];

  for (const route of moduleRoutes) {
    test(`Module route ${route} renders without 5xx or runtime errors`, async ({
      page,
    }) => {
      const tracker = trackRuntimeErrors(page);
      await loginAsTester(page);

      const response = await page.goto(route);
      expect(response?.status() ?? 200).toBeLessThan(500);
      await expect(page).toHaveURL(new RegExp(route.replace("/", "\\/")));

      tracker.assertClean();
    });
  }
});
