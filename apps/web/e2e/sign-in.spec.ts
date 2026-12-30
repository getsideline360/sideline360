import { expect, test } from "@playwright/test";

test("sign-in page renders on the server", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});
