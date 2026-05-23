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

  // After login, we land on the board list. Open the first board.
  const boardListHeader = page.getByRole("heading", { name: "Your Boards" });
  const onBoardList = await boardListHeader
    .waitFor({ state: "visible", timeout: 5000 })
    .then(() => true)
    .catch(() => false);

  if (onBoardList) {
    // Click the Open button on the first board
    await page.locator('[data-testid^="board-item-"]').first()
      .getByRole("button", { name: "Open" })
      .click();
  }

  // Wait for the kanban board columns to appear
  await expect(page.getByTestId("column-col-backlog")).toBeVisible({
    timeout: 15_000,
  });
};
