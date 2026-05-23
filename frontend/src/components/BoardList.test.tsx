import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BoardList } from "@/components/BoardList";
import type { BoardMeta } from "@/lib/api";
import * as api from "@/lib/api";

vi.mock("@/lib/api", () => ({
  fetchMembers: vi.fn(),
  addMember: vi.fn(),
  removeMember: vi.fn(),
  fetchAdminUsers: vi.fn(),
  patchAdminUser: vi.fn(),
  deleteAdminUser: vi.fn(),
}));

const boards: BoardMeta[] = [
  { id: 1, name: "My Board", created_at: "2026-01-01", card_count: 8, role: "owner" },
  { id: 2, name: "Sprint 1", created_at: "2026-01-02", card_count: 3, role: "owner" },
];

const sharedBoards: BoardMeta[] = [
  { id: 3, name: "Team Board", created_at: "2026-01-03", card_count: 2, role: "editor" },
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
    vi.mocked(api.fetchMembers).mockResolvedValue([
      { username: "alice", role: "owner" },
    ]);
    vi.mocked(api.fetchAdminUsers).mockResolvedValue([]);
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
    expect(screen.queryByRole("button", { name: /confirm delete/i })).not.toBeInTheDocument();
  });

  it("calls onLogout", async () => {
    render(<BoardList {...defaultProps} />);
    await userEvent.click(screen.getByRole("button", { name: /log out/i }));
    expect(defaultProps.onLogout).toHaveBeenCalled();
  });

  it("shows Shared badge for editor-role boards", () => {
    render(<BoardList {...defaultProps} boards={sharedBoards} />);
    expect(screen.getByText("Shared")).toBeInTheDocument();
  });

  it("hides rename/delete/share buttons for shared boards", () => {
    render(<BoardList {...defaultProps} boards={sharedBoards} />);
    expect(screen.queryByRole("button", { name: /rename/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();
    // "Share Team Board" action button should not exist (the "Shared" badge is not a button)
    expect(screen.queryByRole("button", { name: /^share /i })).not.toBeInTheDocument();
  });

  it("shows Share button for owned boards", async () => {
    render(<BoardList {...defaultProps} />);
    const shareBtn = screen.getAllByRole("button", { name: /share my board/i })[0];
    expect(shareBtn).toBeInTheDocument();
  });

  it("opens members modal when Share is clicked", async () => {
    render(<BoardList {...defaultProps} />);
    await userEvent.click(screen.getAllByRole("button", { name: /share my board/i })[0]);
    await waitFor(() =>
      expect(screen.getByRole("dialog", { name: /manage members/i })).toBeInTheDocument()
    );
  });

  it("closes members modal on Escape", async () => {
    render(<BoardList {...defaultProps} />);
    await userEvent.click(screen.getAllByRole("button", { name: /share my board/i })[0]);
    await waitFor(() =>
      expect(screen.getByRole("dialog", { name: /manage members/i })).toBeInTheDocument()
    );
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: /manage members/i })).not.toBeInTheDocument();
  });

  it("does not show Admin button when isAdmin is false", () => {
    render(<BoardList {...defaultProps} isAdmin={false} />);
    expect(screen.queryByTestId("admin-panel-btn")).not.toBeInTheDocument();
  });

  it("shows Admin button when isAdmin is true", () => {
    render(<BoardList {...defaultProps} isAdmin={true} />);
    expect(screen.getByTestId("admin-panel-btn")).toBeInTheDocument();
  });

  it("opens Admin panel when Admin button is clicked", async () => {
    vi.mocked(api.fetchAdminUsers).mockResolvedValue([
      { username: "alice", is_admin: false, created_at: "2025-01-01" },
    ]);
    render(<BoardList {...defaultProps} isAdmin={true} />);
    await userEvent.click(screen.getByTestId("admin-panel-btn"));
    await waitFor(() =>
      expect(screen.getByRole("dialog", { name: /admin panel/i })).toBeInTheDocument()
    );
  });

  it("closes Admin panel when close button clicked", async () => {
    vi.mocked(api.fetchAdminUsers).mockResolvedValue([]);
    render(<BoardList {...defaultProps} isAdmin={true} />);
    await userEvent.click(screen.getByTestId("admin-panel-btn"));
    await waitFor(() =>
      expect(screen.getByRole("dialog", { name: /admin panel/i })).toBeInTheDocument()
    );
    await userEvent.click(screen.getByRole("button", { name: /close/i }));
    expect(screen.queryByRole("dialog", { name: /admin panel/i })).not.toBeInTheDocument();
  });
});
