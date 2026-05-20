import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NewCardForm } from "@/components/NewCardForm";

describe("NewCardForm", () => {
  it("opens the form and submits a card", async () => {
    const onAdd = vi.fn();
    render(<NewCardForm onAdd={onAdd} />);
    await userEvent.click(screen.getByRole("button", { name: /add a card/i }));
    await userEvent.type(screen.getByPlaceholderText(/card title/i), "New task");
    await userEvent.type(screen.getByPlaceholderText(/details/i), "Some notes");
    await userEvent.click(screen.getByRole("button", { name: /add card/i }));
    expect(onAdd).toHaveBeenCalledWith("New task", "Some notes");
  });

  it("does not submit when title is empty", async () => {
    const onAdd = vi.fn();
    render(<NewCardForm onAdd={onAdd} />);
    await userEvent.click(screen.getByRole("button", { name: /add a card/i }));
    await userEvent.click(screen.getByRole("button", { name: /add card/i }));
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("cancels and clears the form", async () => {
    const onAdd = vi.fn();
    render(<NewCardForm onAdd={onAdd} />);
    await userEvent.click(screen.getByRole("button", { name: /add a card/i }));
    await userEvent.type(screen.getByPlaceholderText(/card title/i), "Draft");
    await userEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(screen.getByRole("button", { name: /add a card/i })).toBeInTheDocument();
    expect(onAdd).not.toHaveBeenCalled();
  });
});
