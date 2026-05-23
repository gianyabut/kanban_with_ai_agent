import { fireEvent, render, screen } from "@testing-library/react";
import { DndContext } from "@dnd-kit/core";
import { KanbanCard } from "@/components/KanbanCard";

const baseCard = { id: "card-1", title: "Task", details: "Notes", priority: "none" as const, due_date: null, assignee: null, labels: [] };

describe("KanbanCard", () => {
  it("renders title and details", () => {
    render(
      <DndContext>
        <KanbanCard card={baseCard} onDelete={() => {}} onEdit={() => {}} />
      </DndContext>
    );
    expect(screen.getByText("Task")).toBeInTheDocument();
    expect(screen.getByText("Notes")).toBeInTheDocument();
  });

  it("calls onDelete when Remove is clicked", () => {
    const onDelete = vi.fn();
    render(
      <DndContext>
        <KanbanCard card={baseCard} onDelete={onDelete} onEdit={() => {}} />
      </DndContext>
    );
    fireEvent.click(screen.getByRole("button", { name: /remove task/i }));
    expect(onDelete).toHaveBeenCalledWith("card-1");
  });

  it("calls onEdit when card title area is clicked", () => {
    const onEdit = vi.fn();
    render(
      <DndContext>
        <KanbanCard card={baseCard} onDelete={() => {}} onEdit={onEdit} />
      </DndContext>
    );
    fireEvent.click(screen.getByRole("button", { name: /edit task/i }));
    expect(onEdit).toHaveBeenCalledWith(baseCard);
  });

  it("shows priority dot for high priority", () => {
    const card = { ...baseCard, priority: "high" as const };
    render(
      <DndContext>
        <KanbanCard card={card} onDelete={() => {}} onEdit={() => {}} />
      </DndContext>
    );
    const dot = document.querySelector(".bg-red-500");
    expect(dot).toBeInTheDocument();
  });

  it("shows due date when set", () => {
    const card = { ...baseCard, due_date: "2030-12-31" };
    render(
      <DndContext>
        <KanbanCard card={card} onDelete={() => {}} onEdit={() => {}} />
      </DndContext>
    );
    expect(screen.getByText(/due/i)).toBeInTheDocument();
  });

  it("shows assignee when set", () => {
    const card = { ...baseCard, assignee: "alice" };
    render(
      <DndContext>
        <KanbanCard card={card} onDelete={() => {}} onEdit={() => {}} />
      </DndContext>
    );
    expect(screen.getByText("alice")).toBeInTheDocument();
  });

  it("shows labels when set", () => {
    const card = { ...baseCard, labels: ["bug", "urgent"] };
    render(
      <DndContext>
        <KanbanCard card={card} onDelete={() => {}} onEdit={() => {}} />
      </DndContext>
    );
    expect(screen.getByText("Bug")).toBeInTheDocument();
    expect(screen.getByText("Urgent")).toBeInTheDocument();
  });

  it("shows no labels when empty", () => {
    render(
      <DndContext>
        <KanbanCard card={baseCard} onDelete={() => {}} onEdit={() => {}} />
      </DndContext>
    );
    expect(screen.queryByText("Bug")).not.toBeInTheDocument();
  });
});
