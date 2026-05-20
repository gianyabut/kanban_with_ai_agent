import type { Page } from "@playwright/test";

/** Mouse drag for @dnd-kit; targets the column drop zone center. */
export const dragCardToColumn = async (
  page: Page,
  cardTestId: string,
  columnId: string
) => {
  const card = page.getByTestId(cardTestId);
  const dropZone = page.getByTestId(`drop-${columnId}`);
  const cardBox = await card.boundingBox();
  const dropBox = await dropZone.boundingBox();
  if (!cardBox || !dropBox) {
    throw new Error("Unable to resolve drag coordinates.");
  }

  await page.mouse.move(
    cardBox.x + cardBox.width / 2,
    cardBox.y + cardBox.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(
    dropBox.x + dropBox.width / 2,
    dropBox.y + dropBox.height / 2,
    { steps: 20 }
  );
  await page.mouse.up();
};
