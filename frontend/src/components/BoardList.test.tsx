import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BoardList } from "@/components/BoardList";
import type { BoardMeta } from "@/lib/api";

const boards: BoardMeta[] = [
  { id: 1, name: "My Board", created_at: "2026-01-01", card_count: 8 },
  { id: 2, name: "Sprint 1", created_at: "2026-01-02", card_count: 3 },
];

const defaultProps = {
  username: "alice",
  boards,
  onSelectBoard: vi.fn(),
  onCreateBoard: vi.fn(),
  onDeleteBoard: vi.fn(),
  onRenameBoard: vi.fn(),
  onLogout: vi.fn(),
};

describe("BoardList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders all boards", () => {
    render(<BoardList {...defaultProps} />);
    expect(screen.getByText("My Board")).toBeInTheDocument();
    expect(screen.getByText("Sprint 1")).toBeInTheDocument();
  });

  it("calls onSelectBoard when Open is clicked", async () => {
    render(<BoardList {...defaultProps} />);
    const items = screen.getAllByRole("button", { name: /open/i });
    await userEvent.click(items[0]);
    expect(defaultProps.onSelectBoard).toHaveBeenCalledWith(1);
  });

  it("creates a new board", async () => {
    defaultProps.onCreateBoard.mockResolvedValue(undefined);
    render(<BoardList {...defaultProps} />);
    await userEvent.type(screen.getByTestId("new-board-name"), "New Sprint");
    await userEvent.click(screen.getByTestId("create-board-btn"));
    await waitFor(() => {
      expect(defaultProps.onCreateBoard).toHaveBeenCalledWith("New Sprint");
    });
  });

  it("confirms before deleting a board", async () => {
    render(<BoardList {...defaultProps} />);
    await userEvent.click(screen.getAllByRole("button", { name: /delete my board/i })[0]);
    // Confirmation buttons appear
    expect(screen.getByRole("button", { name: /confirm delete/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /cancel/i })).toBeInTheDocument();
  });

  it("deletes a board after confirmation", async () => {
    defaultProps.onDeleteBoard.mockResolvedValue(undefined);
    render(<BoardList {...defaultProps} />);
    await userEvent.click(screen.getAllByRole("button", { name: /delete my board/i })[0]);
    await userEvent.click(screen.getByRole("button", { name: /confirm delete/i }));
    expect(defaultProps.onDeleteBoard).toHaveBeenCalledWith(1);
  });

  it("shows empty state when no boards exist", () => {
    render(<BoardList {...defaultProps} boards={[]} />);
    expect(screen.getByText(/no boards yet/i)).toBeInTheDocument();
  });

  it("creates a board with Enter key", async () => {
    defaultProps.onCreateBoard.mockResolvedValue(undefined);
    render(<BoardList {...defaultProps} />);
    await userEvent.type(screen.getByTestId("new-board-name"), "Quick Board{Enter}");
    await waitFor(() => {
      expect(defaultProps.onCreateBoard).toHaveBeenCalledWith("Quick Board");
    });
  });

  it("cancels delete confirmation", async () => {
    render(<BoardList {...defaultProps} />);
    await userEvent.click(screen.getAllByRole("button", { name: /delete my board/i })[0]);
    await userEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(defaultProps.onDeleteBoard).not.toHaveBeenCalled();
    // Confirm button should be gone
    expect(screen.queryByRole("button", { name: /confirm delete/i })).not.toBeInTheDocument();
  });

  it("calls onLogout", async () => {
    render(<BoardList {...defaultProps} />);
    await userEvent.click(screen.getByRole("button", { name: /log out/i }));
    expect(defaultProps.onLogout).toHaveBeenCalled();
  });
});
