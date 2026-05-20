import { fireEvent, render, screen } from "@testing-library/react";
import { DndContext } from "@dnd-kit/core";
import { KanbanCard } from "@/components/KanbanCard";

describe("KanbanCard", () => {
  it("renders title and details", () => {
    render(
      <DndContext>
        <KanbanCard
          card={{ id: "card-1", title: "Task", details: "Notes" }}
          onDelete={() => {}}
        />
      </DndContext>
    );
    expect(screen.getByText("Task")).toBeInTheDocument();
    expect(screen.getByText("Notes")).toBeInTheDocument();
  });

  it("calls onDelete when Remove is clicked", async () => {
    const onDelete = vi.fn();
    render(
      <DndContext>
        <KanbanCard
          card={{ id: "card-1", title: "Task", details: "Notes" }}
          onDelete={onDelete}
        />
      </DndContext>
    );
    fireEvent.click(screen.getByRole("button", { name: /remove task/i }));
    expect(onDelete).toHaveBeenCalledWith("card-1");
  });
});
