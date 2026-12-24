import { expect, test } from "@playwright/test";
import { loginAsTester, trackRuntimeErrors } from "./helpers/auth";

test.describe("Dashboard & Notifications", () => {
  test("Overview loads cleanly and Notification Bell supports Mark all read", async ({
    page,
  }) => {
    const tracker = trackRuntimeErrors(page);
    await loginAsTester(page);

    await expect(
      page.getByRole("heading", { name: "Workspace Overview" }),
    ).toBeVisible();

    const bellButton = page.getByRole("button", { name: "Notifications" });
    await expect(bellButton).toBeVisible();
    await bellButton.click();

    await expect(page.getByText("Notifications")).toBeVisible();
    await expect(page.getByRole("link", { name: "View Approvals" })).toBeVisible();

    // If there are unread notifications, verify Mark all read clears the badge.
    const markAllRead = page.getByRole("button", { name: /Mark all read/i });
    if (await markAllRead.isVisible()) {
      await markAllRead.click();
      await expect(markAllRead).toBeHidden();
    }

    tracker.assertClean();
  });
});
