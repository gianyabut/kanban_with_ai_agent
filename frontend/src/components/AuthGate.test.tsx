import { render, screen, waitFor } from "@testing-library/react";
import { AuthGate } from "@/components/AuthGate";
import * as api from "@/lib/api";

vi.mock("@/lib/api");
vi.mock("@/components/KanbanBoard", () => ({
  KanbanBoard: ({ username }: { username: string }) => (
    <div data-testid="kanban-board">Board for {username}</div>
  ),
}));

describe("AuthGate", () => {
  beforeEach(() => {
    vi.mocked(api.fetchMe).mockReset();
    vi.mocked(api.login).mockReset();
    vi.mocked(api.logout).mockReset();
  });

  it("shows login when not authenticated", async () => {
    vi.mocked(api.fetchMe).mockResolvedValue(null);
    render(<AuthGate />);
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Sign in to Kanban Studio" })
      ).toBeInTheDocument();
    });
  });

  it("shows kanban when session exists", async () => {
    vi.mocked(api.fetchMe).mockResolvedValue({ username: "user" });
    render(<AuthGate />);
    await waitFor(() => {
      expect(screen.getByTestId("kanban-board")).toHaveTextContent("user");
    });
  });
});
