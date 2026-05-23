import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BoardMembersModal } from "@/components/BoardMembersModal";
import * as api from "@/lib/api";

vi.mock("@/lib/api", () => ({
  fetchMembers: vi.fn(),
  addMember: vi.fn(),
  removeMember: vi.fn(),
}));

const defaultProps = {
  boardId: 1,
  boardName: "My Board",
  currentUsername: "alice",
  isOwner: true,
  onClose: vi.fn(),
};

const ownerMember: api.BoardMember = { username: "alice", role: "owner" };
const editorMember: api.BoardMember = { username: "bob", role: "editor" };

describe("BoardMembersModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.fetchMembers).mockResolvedValue([ownerMember, editorMember]);
    vi.mocked(api.addMember).mockResolvedValue({ username: "carol", role: "editor" });
    vi.mocked(api.removeMember).mockResolvedValue(undefined);
  });

  it("renders board name in header", async () => {
    render(<BoardMembersModal {...defaultProps} />);
    expect(screen.getByText("My Board")).toBeInTheDocument();
  });

  it("loads and displays members", async () => {
    render(<BoardMembersModal {...defaultProps} />);
    await waitFor(() => expect(screen.getByTestId("member-alice")).toBeInTheDocument());
    expect(screen.getByTestId("member-bob")).toBeInTheDocument();
    expect(screen.getByText("owner")).toBeInTheDocument();
    expect(screen.getByText("editor")).toBeInTheDocument();
  });

  it("calls onClose when Escape is pressed", async () => {
    const onClose = vi.fn();
    render(<BoardMembersModal {...defaultProps} onClose={onClose} />);
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });

  it("calls onClose when X button is clicked", async () => {
    const onClose = vi.fn();
    render(<BoardMembersModal {...defaultProps} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: /close/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it("calls onClose when backdrop is clicked", async () => {
    const onClose = vi.fn();
    render(<BoardMembersModal {...defaultProps} onClose={onClose} />);
    const backdrop = screen.getByRole("dialog");
    await userEvent.click(backdrop);
    expect(onClose).toHaveBeenCalled();
  });

  it("shows invite form for owner", async () => {
    render(<BoardMembersModal {...defaultProps} isOwner={true} />);
    expect(screen.getByLabelText("Username to invite")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /invite/i })).toBeInTheDocument();
  });

  it("hides invite form for non-owner", async () => {
    render(<BoardMembersModal {...defaultProps} isOwner={false} />);
    expect(screen.queryByLabelText("Username to invite")).not.toBeInTheDocument();
  });

  it("adds a member", async () => {
    render(<BoardMembersModal {...defaultProps} />);
    const input = screen.getByLabelText("Username to invite");
    await userEvent.type(input, "carol");
    await userEvent.click(screen.getByRole("button", { name: /invite/i }));
    await waitFor(() => expect(api.addMember).toHaveBeenCalledWith(1, "carol"));
    await waitFor(() => expect(screen.getByTestId("member-carol")).toBeInTheDocument());
  });

  it("shows error when adding a non-existent user", async () => {
    vi.mocked(api.addMember).mockRejectedValue(new Error("User not found"));
    render(<BoardMembersModal {...defaultProps} />);
    await userEvent.type(screen.getByLabelText("Username to invite"), "ghost");
    await userEvent.click(screen.getByRole("button", { name: /invite/i }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("User not found"));
  });

  it("shows delete button for editor members (owner view)", async () => {
    render(<BoardMembersModal {...defaultProps} isOwner={true} />);
    await waitFor(() => expect(screen.getByTestId("member-bob")).toBeInTheDocument());
    const bobItem = screen.getByTestId("member-bob");
    expect(bobItem.querySelector("[aria-label]")).toBeTruthy();
  });

  it("removes a member", async () => {
    render(<BoardMembersModal {...defaultProps} isOwner={true} />);
    await waitFor(() => expect(screen.getByTestId("member-bob")).toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: /remove bob/i }));
    await waitFor(() => expect(api.removeMember).toHaveBeenCalledWith(1, "bob"));
    await waitFor(() =>
      expect(screen.queryByTestId("member-bob")).not.toBeInTheDocument()
    );
  });

  it("shows leave button for current member (non-owner)", async () => {
    vi.mocked(api.fetchMembers).mockResolvedValue([
      ownerMember,
      { username: "alice", role: "editor" },
    ]);
    render(
      <BoardMembersModal
        {...defaultProps}
        isOwner={false}
        currentUsername="alice"
      />
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /leave board/i })).toBeInTheDocument()
    );
  });

  it("calls onClose after leaving board", async () => {
    const onClose = vi.fn();
    vi.mocked(api.fetchMembers).mockResolvedValue([
      ownerMember,
      { username: "alice", role: "editor" },
    ]);
    render(
      <BoardMembersModal
        {...defaultProps}
        isOwner={false}
        currentUsername="alice"
        onClose={onClose}
      />
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /leave board/i })).toBeInTheDocument()
    );
    await userEvent.click(screen.getByRole("button", { name: /leave board/i }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});
