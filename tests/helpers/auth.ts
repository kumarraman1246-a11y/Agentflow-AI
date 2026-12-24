import { expect, type Page } from "@playwright/test";

export const TEST_USER_EMAIL =
  process.env.E2E_EMAIL ?? "tester789@yopmail.com";
export const TEST_USER_PASSWORD =
  process.env.E2E_PASSWORD ?? "tester789@yopmail.com";

/**
 * Logs in via /login using the configured E2E account.
 */
export async function loginAsTester(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByRole("textbox", { name: "Email address" }).fill(TEST_USER_EMAIL);
  await page.getByRole("textbox", { name: "Password" }).fill(TEST_USER_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

/**
 * Attaches listeners for uncaught page errors and HTTP 5xx responses so any
 * hidden runtime bugs are surfaced as test failures and logged to Excel.
 */
export function trackRuntimeErrors(page: Page) {
  const pageErrors: string[] = [];
  const serverErrors: string[] = [];

  page.on("pageerror", (err) => {
    pageErrors.push(err.message || String(err));
  });

  page.on("response", (res) => {
    if (res.status() >= 500) {
      serverErrors.push(`${res.status()} ${res.url()}`);
    }
  });

  return {
    assertClean() {
      expect(
        pageErrors,
        `Uncaught page errors detected: ${pageErrors.join(" | ")}`,
      ).toEqual([]);
      expect(
        serverErrors,
        `HTTP 5xx responses detected: ${serverErrors.join(" | ")}`,
      ).toEqual([]);
    },
  };
}
