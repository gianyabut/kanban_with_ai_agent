import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CardDetailModal } from "@/components/CardDetailModal";
import type { Card } from "@/lib/kanban";

const baseCard: Card = {
  id: "card-1",
  title: "Original title",
  details: "Original details",
  priority: "none",
  due_date: null,
};

describe("CardDetailModal", () => {
  it("renders with pre-filled fields", () => {
    render(<CardDetailModal card={baseCard} onSave={() => {}} onClose={() => {}} />);
    expect(screen.getByDisplayValue("Original title")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Original details")).toBeInTheDocument();
  });

  it("calls onClose when Cancel is clicked", async () => {
    const onClose = vi.fn();
    render(<CardDetailModal card={baseCard} onSave={() => {}} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it("calls onClose when X button is clicked", async () => {
    const onClose = vi.fn();
    render(<CardDetailModal card={baseCard} onSave={() => {}} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: /close/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it("calls onClose when backdrop is clicked", async () => {
    const onClose = vi.fn();
    render(<CardDetailModal card={baseCard} onSave={() => {}} onClose={onClose} />);
    const backdrop = screen.getByRole("dialog");
    await userEvent.click(backdrop);
    expect(onClose).toHaveBeenCalled();
  });

  it("calls onClose on Escape key", async () => {
    const onClose = vi.fn();
    render(<CardDetailModal card={baseCard} onSave={() => {}} onClose={onClose} />);
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });

  it("saves updated card on submit", async () => {
    const onSave = vi.fn();
    const onClose = vi.fn();
    render(<CardDetailModal card={baseCard} onSave={onSave} onClose={onClose} />);

    const titleInput = screen.getByLabelText(/title/i);
    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, "Updated title");

    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ id: "card-1", title: "Updated title" })
    );
    expect(onClose).toHaveBeenCalled();
  });

  it("does not save when title is empty", async () => {
    const onSave = vi.fn();
    render(<CardDetailModal card={baseCard} onSave={onSave} onClose={() => {}} />);
    const titleInput = screen.getByLabelText(/title/i);
    await userEvent.clear(titleInput);
    await userEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(onSave).not.toHaveBeenCalled();
  });

  it("allows changing priority", async () => {
    const onSave = vi.fn();
    render(<CardDetailModal card={baseCard} onSave={onSave} onClose={() => {}} />);
    await userEvent.selectOptions(screen.getByLabelText(/priority/i), "high");
    await userEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ priority: "high" }));
  });

  it("allows setting a due date", async () => {
    const onSave = vi.fn();
    render(<CardDetailModal card={baseCard} onSave={onSave} onClose={() => {}} />);
    const dateInput = screen.getByLabelText(/due date/i);
    await userEvent.type(dateInput, "2030-12-31");
    await userEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ due_date: "2030-12-31" }));
  });

  it("clears due date when input is cleared", async () => {
    const cardWithDate: Card = { ...baseCard, due_date: "2030-01-01" };
    const onSave = vi.fn();
    render(<CardDetailModal card={cardWithDate} onSave={onSave} onClose={() => {}} />);
    const dateInput = screen.getByLabelText(/due date/i);
    await userEvent.clear(dateInput);
    await userEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ due_date: null }));
  });
});
