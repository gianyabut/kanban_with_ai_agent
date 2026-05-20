import { expect, type Page } from "@playwright/test";

export const signIn = async (
  page: Page,
  username = "user",
  password = "password"
) => {
  await page.goto("/");
  const signInHeading = page.getByRole("heading", {
    name: "Sign in to Kanban Studio",
  });
  const onLoginPage = await signInHeading
    .waitFor({ state: "visible", timeout: 3000 })
    .then(() => true)
    .catch(() => false);

  if (onLoginPage) {
    await page.getByLabel("Username").fill(username);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
  }

  await expect(
    page.getByRole("heading", { name: "Kanban Studio" })
  ).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("column-col-backlog")).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.locator('[data-testid^="column-"]')).toHaveCount(5);
};
