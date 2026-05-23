import { expect, test } from "@playwright/test";
import { signIn } from "./helpers/auth";

test.describe("Authentication", () => {
  test.beforeEach(async ({ context }) => {
    await context.clearCookies();
  });

  test("shows login when not authenticated", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Sign in to Kanban Studio" })
    ).toBeVisible();
    await expect(page.getByLabel("Username")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByTestId("column-col-backlog")).toHaveCount(0);
  });

  test("rejects invalid credentials", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Username").fill("user");
    await page.getByLabel("Password").fill("wrong");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText(/invalid credentials/i)).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Sign in to Kanban Studio" })
    ).toBeVisible();
  });

  test("signs in and shows the kanban board", async ({ page }) => {
    await signIn(page);
    await expect(page.locator('[data-testid^="column-"]')).toHaveCount(5);
    await expect(page.getByText("Signed in as")).toBeVisible();
    await expect(page.getByText("user", { exact: true })).toBeVisible();
  });

  test("persists session after reload", async ({ page }) => {
    await signIn(page);
    await page.reload();
    // After reload, the board list shows; open the first board again
    const boardListHeader = page.getByRole("heading", { name: "Your Boards" });
    const onBoardList = await boardListHeader
      .waitFor({ state: "visible", timeout: 5000 })
      .then(() => true)
      .catch(() => false);
    if (onBoardList) {
      await page.locator('[data-testid^="board-item-"]').first()
        .getByRole("button", { name: "Open" })
        .click();
    }
    await expect(page.getByTestId("column-col-backlog")).toBeVisible({ timeout: 10_000 });
    await expect(
      page.getByRole("heading", { name: "Sign in to Kanban Studio" })
    ).toHaveCount(0);
  });

  test("logs out and returns to login", async ({ page }) => {
    await signIn(page);
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(
      page.getByRole("heading", { name: "Sign in to Kanban Studio" })
    ).toBeVisible();
    await expect(page.getByTestId("column-col-backlog")).toHaveCount(0);
  });
});
