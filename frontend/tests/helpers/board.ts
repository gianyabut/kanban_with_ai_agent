import type { Page } from "@playwright/test";

const SEED_BOARD = {
  columns: [
    { id: "col-backlog", title: "Backlog", cardIds: ["card-1", "card-2"] },
    { id: "col-discovery", title: "Discovery", cardIds: ["card-3"] },
    { id: "col-progress", title: "In Progress", cardIds: ["card-4", "card-5"] },
    { id: "col-review", title: "Review", cardIds: ["card-6"] },
    { id: "col-done", title: "Done", cardIds: ["card-7", "card-8"] },
  ],
  cards: {
    "card-1": { id: "card-1", title: "Align roadmap themes", details: "Draft quarterly themes with impact statements and metrics.", priority: "high", due_date: null, assignee: null, labels: [] },
    "card-2": { id: "card-2", title: "Gather customer signals", details: "Review support tags, sales notes, and churn feedback.", priority: "none", due_date: null, assignee: null, labels: [] },
    "card-3": { id: "card-3", title: "Prototype analytics view", details: "Sketch initial dashboard layout and key drill-downs.", priority: "medium", due_date: null, assignee: null, labels: [] },
    "card-4": { id: "card-4", title: "Refine status language", details: "Standardize column labels and tone across the board.", priority: "none", due_date: null, assignee: null, labels: [] },
    "card-5": { id: "card-5", title: "Design card layout", details: "Add hierarchy and spacing for scanning dense lists.", priority: "low", due_date: null, assignee: null, labels: [] },
    "card-6": { id: "card-6", title: "QA micro-interactions", details: "Verify hover, focus, and loading states.", priority: "none", due_date: null, assignee: null, labels: [] },
    "card-7": { id: "card-7", title: "Ship marketing page", details: "Final copy approved and asset pack delivered.", priority: "none", due_date: null, assignee: null, labels: [] },
    "card-8": { id: "card-8", title: "Close onboarding sprint", details: "Document release notes and share internally.", priority: "none", due_date: null, assignee: null, labels: [] },
  },
};

export async function resetBoard(page: Page): Promise<void> {
  // Get the first board's ID
  const boardsResponse = await page.request.get("/api/boards");
  const boards = await boardsResponse.json() as Array<{ id: number }>;
  if (!boards.length) {
    throw new Error("No boards found for this user");
  }
  const boardId = boards[0].id;

  await page.request.put(`/api/boards/${boardId}`, {
    data: SEED_BOARD,
    headers: { "Content-Type": "application/json" },
  });
}
