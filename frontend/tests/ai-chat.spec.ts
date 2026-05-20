import { expect, test } from "@playwright/test";
import { signIn } from "./helpers/auth";

const boardWithCardInDone = () => {
  const columns = [
    { id: "col-backlog", title: "Backlog", cardIds: ["card-2"] },
    { id: "col-discovery", title: "Discovery", cardIds: ["card-3"] },
    { id: "col-progress", title: "In Progress", cardIds: ["card-4", "card-5"] },
    { id: "col-review", title: "Review", cardIds: ["card-6"] },
    { id: "col-done", title: "Done", cardIds: ["card-1", "card-7", "card-8"] },
  ];
  const cards: Record<string, { id: string; title: string; details: string }> =
    {
      "card-1": {
        id: "card-1",
        title: "Align roadmap themes",
        details: "Draft quarterly themes with impact statements and metrics.",
      },
      "card-2": {
        id: "card-2",
        title: "Gather customer signals",
        details: "Review support tags, sales notes, and churn feedback.",
      },
      "card-3": {
        id: "card-3",
        title: "Prototype analytics view",
        details: "Sketch initial dashboard layout and key drill-downs.",
      },
      "card-4": {
        id: "card-4",
        title: "Refine status language",
        details: "Standardize column labels and tone across the board.",
      },
      "card-5": {
        id: "card-5",
        title: "Design card layout",
        details: "Add hierarchy and spacing for scanning dense lists.",
      },
      "card-6": {
        id: "card-6",
        title: "QA micro-interactions",
        details: "Verify hover, focus, and loading states.",
      },
      "card-7": {
        id: "card-7",
        title: "Ship marketing page",
        details: "Final copy approved and asset pack delivered.",
      },
      "card-8": {
        id: "card-8",
        title: "Close onboarding sprint",
        details: "Document release notes and share internally.",
      },
    };
  return { columns, cards };
};

test.describe("AI chat sidebar", () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
    await expect(page.getByTestId("ai-chat-sidebar")).toBeVisible();
  });

  test("shows sidebar and sends a message", async ({ page }) => {
    await page.route("**/api/ai/chat", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          message: "I moved that card to Done.",
          board: null,
        }),
      });
    });

    await page.getByTestId("ai-chat-input").fill("Move card-1 to Done");
    await page.getByTestId("ai-chat-send").click();
    const messages = page.getByTestId("ai-chat-messages");
    await expect(messages.getByText("Move card-1 to Done")).toBeVisible();
    await expect(messages.getByText("I moved that card to Done.")).toBeVisible();
  });

  test("updates the kanban when AI returns a board", async ({ page }) => {
    await page.route("**/api/ai/chat", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          message: "Moved card-1 to Done.",
          board: boardWithCardInDone(),
        }),
      });
    });

    const doneColumn = page.getByTestId("column-col-done");

    await page.getByTestId("ai-chat-input").fill("Move card-1 to Done");
    await page.getByTestId("ai-chat-send").click();

    await expect(page.getByTestId("ai-chat-messages").getByText("Moved card-1 to Done.")).toBeVisible();
    await expect(doneColumn.getByTestId("card-card-1")).toBeVisible();
    await expect(
      page.getByTestId("column-col-backlog").getByTestId("card-card-1")
    ).toHaveCount(0);
  });
});
