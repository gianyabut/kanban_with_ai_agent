import { expect, test } from "@playwright/test";
import { signIn } from "./helpers/auth";
import { dragCardToColumn } from "./helpers/dnd";
import { resetBoard } from "./helpers/board";

test.describe("Board persistence", () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
    await resetBoard(page);
    await page.reload();
    await expect(page.getByTestId("column-col-backlog")).toBeVisible({
      timeout: 15_000,
    });
  });

  test("persists added card after reload", async ({ page }) => {
    const title = `Persist add ${Date.now()}`;
    const column = page.locator('[data-testid^="column-"]').first();
    await column.getByRole("button", { name: /add a card/i }).click();
    await column.getByPlaceholder("Card title").fill(title);
    await column.getByRole("button", { name: /add card/i }).click();
    await expect(column.getByText(title)).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Kanban Studio" })
    ).toBeVisible();
    await expect(page.getByText(title)).toBeVisible();
  });

  test("persists renamed column after reload", async ({ page }) => {
    const renamed = `Column ${Date.now()}`;
    const column = page.locator('[data-testid^="column-"]').first();
    const savePromise = page.waitForResponse(
      (res) => res.url().includes("/api/board") && res.request().method() === "PUT"
    );
    await column.getByLabel("Column title").fill(renamed);
    await savePromise;

    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Kanban Studio" })
    ).toBeVisible();
    await expect(column.getByLabel("Column title")).toHaveValue(renamed);
  });

  test("persists moved card after reload", async ({ page }) => {
    const title = `Persist move ${Date.now()}`;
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

    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Kanban Studio" })
    ).toBeVisible();
    await expect(targetColumn.locator(`[data-testid="${cardTestId}"]`)).toBeVisible();
  });

  test("persists deleted card after reload", async ({ page }) => {
    const title = `Persist delete ${Date.now()}`;
    const column = page.locator('[data-testid^="column-"]').first();
    await column.getByRole("button", { name: /add a card/i }).click();
    await column.getByPlaceholder("Card title").fill(title);
    await column.getByRole("button", { name: /add card/i }).click();
    const card = column.locator('[data-testid^="card-"]').filter({ hasText: title });
    await expect(card).toBeVisible();
    await card.getByRole("button", { name: new RegExp(`remove ${title}`, "i") }).dispatchEvent("click");
    await expect(card).toHaveCount(0);

    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Kanban Studio" })
    ).toBeVisible();
    await expect(page.getByText(title)).toHaveCount(0);
  });
});
