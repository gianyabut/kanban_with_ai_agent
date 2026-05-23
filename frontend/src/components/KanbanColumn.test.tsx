import type { ReactElement } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DndContext } from "@dnd-kit/core";
import { KanbanColumn } from "@/components/KanbanColumn";

const column = {
  id: "col-test",
  title: "Test Column",
  cardIds: [] as string[],
};

const wrap = (ui: ReactElement) =>
  render(<DndContext>{ui}</DndContext>);

describe("KanbanColumn", () => {
  it("shows empty state when there are no cards", () => {
    wrap(
      <KanbanColumn
        column={column}
        cards={[]}
        onRename={() => {}}
        onAddCard={() => {}}
        onDeleteCard={() => {}}
        onEditCard={() => {}}
        onDeleteColumn={() => {}}
      />
    );
    expect(screen.getByText(/drop a card here/i)).toBeInTheDocument();
  });

  it("renames via onRename", async () => {
    const onRename = vi.fn();
    wrap(
      <KanbanColumn
        column={column}
        cards={[]}
        onRename={onRename}
        onAddCard={() => {}}
        onDeleteCard={() => {}}
        onEditCard={() => {}}
      />
    );
    const input = screen.getByLabelText("Column title");
    await userEvent.clear(input);
    await userEvent.type(input, "Renamed");
    expect(onRename).toHaveBeenCalled();
  });
});
