import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthGate } from "@/components/AuthGate";
import * as api from "@/lib/api";

vi.mock("@/lib/api");

vi.mock("@/components/KanbanBoard", () => ({
  KanbanBoard: ({
    username,
    boardId,
    boardName,
    onLogout,
    onBackToBoards,
  }: {
    username: string;
    boardId: number;
    boardName: string;
    onLogout: () => void;
    onBackToBoards: () => void;
  }) => (
    <div data-testid="kanban-board">
      <span>Board {boardId} ({boardName}) for {username}</span>
      <button onClick={onLogout}>board-logout</button>
      <button onClick={onBackToBoards}>back-to-boards</button>
    </div>
  ),
}));

vi.mock("@/components/BoardList", () => ({
  BoardList: ({
    username,
    isAdmin,
    onSelectBoard,
    onCreateBoard,
    onDeleteBoard,
    onRenameBoard,
    onLogout,
  }: {
    username: string;
    isAdmin?: boolean;
    onSelectBoard: (id: number) => void;
    onCreateBoard: (name: string) => Promise<void>;
    onDeleteBoard: (id: number) => Promise<void>;
    onRenameBoard: (id: number, name: string) => Promise<void>;
    onLogout: () => void;
  }) => (
    <div data-testid="board-list">
      <span>Boards for {username}</span>
      {isAdmin && <span data-testid="is-admin">admin</span>}
      <button onClick={() => onSelectBoard(1)}>select-board</button>
      <button onClick={() => void onCreateBoard("New Board")}>create-board</button>
      <button onClick={() => void onDeleteBoard(1)}>delete-board</button>
      <button onClick={() => void onRenameBoard(1, "Renamed")}>rename-board</button>
      <button onClick={onLogout}>list-logout</button>
    </div>
  ),
}));

vi.mock("@/components/RegisterForm", () => ({
  RegisterForm: ({
    onRegister,
    onShowLogin,
  }: {
    onRegister: (u: string, p: string) => Promise<void>;
    onShowLogin: () => void;
  }) => (
    <div data-testid="register-form">
      <button onClick={() => void onRegister("alice", "pass1234")}>do-register</button>
      <button onClick={onShowLogin}>show-login</button>
    </div>
  ),
}));

const mockBoards = [{ id: 1, name: "My Board", created_at: "2026-01-01", card_count: 3, role: "owner" }];

describe("AuthGate", () => {
  beforeEach(() => {
    vi.mocked(api.fetchMe).mockReset();
    vi.mocked(api.login).mockReset();
    vi.mocked(api.logout).mockReset();
    vi.mocked(api.fetchBoards).mockReset();
    vi.mocked(api.fetchProfile).mockReset();
    vi.mocked(api.register).mockReset();
    vi.mocked(api.createBoard).mockReset();
    vi.mocked(api.deleteBoard).mockReset();
    vi.mocked(api.renameBoard).mockReset();
    vi.mocked(api.fetchProfile).mockResolvedValue({ username: "user", is_admin: false });
  });

  it("shows login when not authenticated", async () => {
    vi.mocked(api.fetchMe).mockResolvedValue(null);
    render(<AuthGate />);
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Sign in to Kanban Studio" })).toBeInTheDocument();
    });
  });

  it("shows board list when session exists", async () => {
    vi.mocked(api.fetchMe).mockResolvedValue({ username: "user" });
    vi.mocked(api.fetchBoards).mockResolvedValue(mockBoards);
    render(<AuthGate />);
    await waitFor(() => {
      expect(screen.getByTestId("board-list")).toHaveTextContent("user");
    });
  });

  it("shows register form when register link clicked", async () => {
    vi.mocked(api.fetchMe).mockResolvedValue(null);
    render(<AuthGate />);
    await waitFor(() => screen.getByRole("button", { name: /create an account/i }));
    await userEvent.click(screen.getByRole("button", { name: /create an account/i }));
    expect(screen.getByTestId("register-form")).toBeInTheDocument();
  });

  it("goes back to login from register", async () => {
    vi.mocked(api.fetchMe).mockResolvedValue(null);
    render(<AuthGate />);
    await waitFor(() => screen.getByRole("button", { name: /create an account/i }));
    await userEvent.click(screen.getByRole("button", { name: /create an account/i }));
    await userEvent.click(screen.getByRole("button", { name: "show-login" }));
    expect(screen.getByRole("heading", { name: "Sign in to Kanban Studio" })).toBeInTheDocument();
  });

  it("registers and lands on board list", async () => {
    vi.mocked(api.fetchMe).mockResolvedValue(null);
    vi.mocked(api.register).mockResolvedValue({ username: "alice" });
    vi.mocked(api.fetchBoards).mockResolvedValue(mockBoards);
    render(<AuthGate />);
    await waitFor(() => screen.getByRole("button", { name: /create an account/i }));
    await userEvent.click(screen.getByRole("button", { name: /create an account/i }));
    await userEvent.click(screen.getByRole("button", { name: "do-register" }));
    await waitFor(() => {
      expect(screen.getByTestId("board-list")).toBeInTheDocument();
    });
  });

  it("selects a board and shows kanban", async () => {
    vi.mocked(api.fetchMe).mockResolvedValue({ username: "user" });
    vi.mocked(api.fetchBoards).mockResolvedValue(mockBoards);
    render(<AuthGate />);
    await waitFor(() => screen.getByTestId("board-list"));
    await userEvent.click(screen.getByRole("button", { name: "select-board" }));
    expect(screen.getByTestId("kanban-board")).toHaveTextContent("Board 1");
  });

  it("logs out from board list", async () => {
    vi.mocked(api.fetchMe).mockResolvedValue({ username: "user" });
    vi.mocked(api.fetchBoards).mockResolvedValue(mockBoards);
    vi.mocked(api.logout).mockResolvedValue(undefined);
    render(<AuthGate />);
    await waitFor(() => screen.getByTestId("board-list"));
    await userEvent.click(screen.getByRole("button", { name: "list-logout" }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Sign in to Kanban Studio" })).toBeInTheDocument();
    });
  });

  it("logs out from kanban board", async () => {
    vi.mocked(api.fetchMe).mockResolvedValue({ username: "user" });
    vi.mocked(api.fetchBoards).mockResolvedValue(mockBoards);
    vi.mocked(api.logout).mockResolvedValue(undefined);
    render(<AuthGate />);
    await waitFor(() => screen.getByTestId("board-list"));
    await userEvent.click(screen.getByRole("button", { name: "select-board" }));
    await userEvent.click(screen.getByRole("button", { name: "board-logout" }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Sign in to Kanban Studio" })).toBeInTheDocument();
    });
  });

  it("goes back to boards from kanban", async () => {
    vi.mocked(api.fetchMe).mockResolvedValue({ username: "user" });
    vi.mocked(api.fetchBoards).mockResolvedValue(mockBoards);
    render(<AuthGate />);
    await waitFor(() => screen.getByTestId("board-list"));
    await userEvent.click(screen.getByRole("button", { name: "select-board" }));
    expect(screen.getByTestId("kanban-board")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "back-to-boards" }));
    await waitFor(() => {
      expect(screen.getByTestId("board-list")).toBeInTheDocument();
    });
  });

  it("creates a board from the list", async () => {
    vi.mocked(api.fetchMe).mockResolvedValue({ username: "user" });
    vi.mocked(api.fetchBoards).mockResolvedValue(mockBoards);
    vi.mocked(api.createBoard).mockResolvedValue({
      id: 2,
      name: "New Board",
      created_at: "2026-01-02",
      card_count: 0, role: "owner",
    });
    render(<AuthGate />);
    await waitFor(() => screen.getByTestId("board-list"));
    await userEvent.click(screen.getByRole("button", { name: "create-board" }));
    await waitFor(() => expect(api.createBoard).toHaveBeenCalledWith("New Board"));
  });

  it("deletes a board from the list", async () => {
    vi.mocked(api.fetchMe).mockResolvedValue({ username: "user" });
    vi.mocked(api.fetchBoards).mockResolvedValue(mockBoards);
    vi.mocked(api.deleteBoard).mockResolvedValue(undefined);
    render(<AuthGate />);
    await waitFor(() => screen.getByTestId("board-list"));
    await userEvent.click(screen.getByRole("button", { name: "delete-board" }));
    await waitFor(() => expect(api.deleteBoard).toHaveBeenCalledWith(1));
  });

  it("shows login when fetchBoards fails after successful login", async () => {
    vi.mocked(api.fetchMe).mockResolvedValue(null);
    vi.mocked(api.login).mockResolvedValue({ username: "user" });
    vi.mocked(api.fetchBoards).mockRejectedValue(new Error("Server error"));
    render(<AuthGate />);
    await waitFor(() => screen.getByRole("heading", { name: "Sign in to Kanban Studio" }));
    await userEvent.type(screen.getByLabelText("Username"), "user");
    await userEvent.type(screen.getByLabelText("Password"), "password");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Sign in to Kanban Studio" })).toBeInTheDocument();
    });
  });

  it("shows login when fetchMe throws", async () => {
    vi.mocked(api.fetchMe).mockRejectedValue(new Error("Network error"));
    render(<AuthGate />);
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Sign in to Kanban Studio" })).toBeInTheDocument();
    });
  });

  it("passes isAdmin=true to BoardList when user is admin", async () => {
    vi.mocked(api.fetchMe).mockResolvedValue({ username: "admin", is_admin: true });
    vi.mocked(api.fetchBoards).mockResolvedValue(mockBoards);
    vi.mocked(api.fetchProfile).mockResolvedValue({ username: "admin", is_admin: true });
    render(<AuthGate />);
    await waitFor(() => screen.getByTestId("board-list"));
    expect(screen.getByTestId("is-admin")).toBeInTheDocument();
  });

  it("passes isAdmin=false when user is not admin", async () => {
    vi.mocked(api.fetchMe).mockResolvedValue({ username: "user" });
    vi.mocked(api.fetchBoards).mockResolvedValue(mockBoards);
    vi.mocked(api.fetchProfile).mockResolvedValue({ username: "user", is_admin: false });
    render(<AuthGate />);
    await waitFor(() => screen.getByTestId("board-list"));
    expect(screen.queryByTestId("is-admin")).not.toBeInTheDocument();
  });

  it("renames a board from the list", async () => {
    vi.mocked(api.fetchMe).mockResolvedValue({ username: "user" });
    vi.mocked(api.fetchBoards).mockResolvedValue(mockBoards);
    vi.mocked(api.renameBoard).mockResolvedValue({
      id: 1,
      name: "Renamed",
      created_at: "2026-01-01",
      card_count: 3, role: "owner",
    });
    render(<AuthGate />);
    await waitFor(() => screen.getByTestId("board-list"));
    await userEvent.click(screen.getByRole("button", { name: "rename-board" }));
    await waitFor(() => expect(api.renameBoard).toHaveBeenCalledWith(1, "Renamed"));
  });
});
