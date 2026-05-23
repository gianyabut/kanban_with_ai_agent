import { expect, test } from "@playwright/test";
import { signIn } from "./helpers/auth";
import { dragCardToColumn } from "./helpers/dnd";
import { resetBoard } from "./helpers/board";

test.describe("Kanban board", () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
    await resetBoard(page);
    await page.reload();
    // After reload, land on board list and open first board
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
    await expect(page.getByTestId("column-col-backlog")).toBeVisible({ timeout: 15_000 });
  });

  test("loads the kanban board", async ({ page }) => {
    await expect(page.locator('[data-testid^="column-"]')).toHaveCount(5);
    await expect(page.getByTestId("ai-chat-sidebar")).toBeVisible();
  });

  test("adds a card to a column", async ({ page }) => {
    const title = `Playwright card ${Date.now()}`;
    const firstColumn = page.locator('[data-testid^="column-"]').first();
    await firstColumn.getByRole("button", { name: /add a card/i }).click();
    await firstColumn.getByPlaceholder("Card title").fill(title);
    await firstColumn.getByPlaceholder("Details").fill("Added via e2e.");
    await firstColumn.getByRole("button", { name: /add card/i }).click();
    await expect(firstColumn.getByText(title)).toBeVisible();
  });

  test("renames a column", async ({ page }) => {
    const firstColumn = page.locator('[data-testid^="column-"]').first();
    const titleInput = firstColumn.getByLabel("Column title");
    await titleInput.fill("Renamed Column");
    await expect(titleInput).toHaveValue("Renamed Column");
    await expect(page.getByText("Renamed Column").first()).toBeVisible();
  });

  test("removes a card", async ({ page }) => {
    const firstColumn = page.locator('[data-testid^="column-"]').first();
    await firstColumn.getByRole("button", { name: /add a card/i }).click();
    await firstColumn.getByPlaceholder("Card title").fill("Card to remove");
    await firstColumn.getByRole("button", { name: /add card/i }).click();
    const card = firstColumn
      .locator('[data-testid^="card-"]')
      .filter({ hasText: "Card to remove" });
    await expect(card).toBeVisible();
    await card
      .getByRole("button", { name: /remove card to remove/i })
      .click({ force: true });
    await expect(card).toHaveCount(0);
  });

  test("cancels adding a card", async ({ page }) => {
    const firstColumn = page.locator('[data-testid^="column-"]').first();
    await firstColumn.getByRole("button", { name: /add a card/i }).click();
    await firstColumn.getByPlaceholder("Card title").fill("Should not appear");
    await firstColumn.getByRole("button", { name: /cancel/i }).click();
    await expect(firstColumn.getByText("Should not appear")).toHaveCount(0);
    await expect(
      firstColumn.getByRole("button", { name: /add a card/i })
    ).toBeVisible();
  });

  test("moves a card out of Discovery (single-card column)", async ({ page }) => {
    const targetColumn = page.getByTestId("column-col-done");
    await dragCardToColumn(page, "card-card-3", "col-done");
    await expect(targetColumn.getByTestId("card-card-3")).toBeVisible();
    await expect(
      page.getByTestId("column-col-discovery").getByTestId("card-card-3")
    ).toHaveCount(0);
  });

  test("moves a card out of Review (single-card column)", async ({ page }) => {
    const targetColumn = page.getByTestId("column-col-backlog");
    await dragCardToColumn(page, "card-card-6", "col-backlog");
    await expect(targetColumn.getByTestId("card-card-6")).toBeVisible();
  });

  test("moves a card between columns", async ({ page }) => {
    const title = `Move ${Date.now()}`;
    const sourceColumn = page.getByTestId("column-col-backlog");
    const targetColumn = page.getByTestId("column-col-done");
    await sourceColumn.getByRole("button", { name: /add a card/i }).click();
    await sourceColumn.getByPlaceholder("Card title").fill(title);
    await sourceColumn.getByRole("button", { name: /add card/i }).click();
    const card = sourceColumn
      .locator('[data-testid^="card-"]')
      .filter({ hasText: title });
    await expect(card).toBeVisible();
    const cardTestId = await card.getAttribute("data-testid");
    if (!cardTestId) {
      throw new Error("Card test id not found.");
    }
    await dragCardToColumn(page, cardTestId, "col-done");
    await expect(targetColumn.locator(`[data-testid="${cardTestId}"]`)).toBeVisible();
  });
});
