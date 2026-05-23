import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AiChatSidebar } from "@/components/AiChatSidebar";
import { initialData } from "@/lib/kanban";

vi.mock("@/lib/api", () => ({
  sendChat: vi.fn(),
}));

import { sendChat } from "@/lib/api";

const movedBoard = () => {
  const board = structuredClone(initialData);
  const backlog = board.columns.find((c) => c.id === "col-backlog");
  const done = board.columns.find((c) => c.id === "col-done");
  if (!backlog || !done) throw new Error("Seed columns missing");
  const cardId = backlog.cardIds.find((id) => id === "card-1");
  if (cardId) {
    backlog.cardIds = backlog.cardIds.filter((id) => id !== cardId);
    done.cardIds = [cardId, ...done.cardIds];
  }
  return board;
};

const defaultProps = { boardId: 1, onBoardUpdate: vi.fn() };

describe("AiChatSidebar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the sidebar and empty state", () => {
    render(<AiChatSidebar {...defaultProps} />);
    expect(screen.getByTestId("ai-chat-sidebar")).toBeInTheDocument();
    expect(screen.getByText(/ask to move cards/i)).toBeInTheDocument();
  });

  it("sends a message and shows the assistant reply", async () => {
    vi.mocked(sendChat).mockResolvedValue({ message: "Moved card-1 to Done.", board: null });

    render(<AiChatSidebar {...defaultProps} />);
    await userEvent.type(screen.getByTestId("ai-chat-input"), "Move card-1");
    await userEvent.click(screen.getByTestId("ai-chat-send"));

    await waitFor(() => {
      expect(sendChat).toHaveBeenCalledWith(1, "Move card-1", []);
    });
    expect(screen.getByText("Move card-1")).toBeInTheDocument();
    expect(screen.getByText("Moved card-1 to Done.")).toBeInTheDocument();
  });

  it("applies board updates from the assistant", async () => {
    const board = movedBoard();
    vi.mocked(sendChat).mockResolvedValue({ message: "Done.", board });
    const onBoardUpdate = vi.fn();

    render(<AiChatSidebar boardId={1} onBoardUpdate={onBoardUpdate} />);
    await userEvent.type(screen.getByTestId("ai-chat-input"), "Move to Done");
    await userEvent.click(screen.getByTestId("ai-chat-send"));

    await waitFor(() => {
      expect(onBoardUpdate).toHaveBeenCalledWith(board);
    });
  });

  it("shows an error when chat fails", async () => {
    vi.mocked(sendChat).mockRejectedValue(new Error("Model returned invalid JSON"));

    render(<AiChatSidebar {...defaultProps} />);
    await userEvent.type(screen.getByTestId("ai-chat-input"), "Hello");
    await userEvent.click(screen.getByTestId("ai-chat-send"));

    await waitFor(() => {
      expect(screen.getByTestId("ai-chat-error")).toHaveTextContent(
        "Model returned invalid JSON"
      );
    });
  });

  it("sends on Enter without Shift", async () => {
    vi.mocked(sendChat).mockResolvedValue({ message: "OK", board: null });

    render(<AiChatSidebar {...defaultProps} />);
    const input = screen.getByTestId("ai-chat-input");
    await userEvent.type(input, "Hi{enter}");

    await waitFor(() => expect(sendChat).toHaveBeenCalled());
  });

  it("can close and reopen the sidebar", async () => {
    render(<AiChatSidebar {...defaultProps} />);
    await userEvent.click(screen.getByTestId("ai-chat-close"));
    expect(screen.queryByTestId("ai-chat-sidebar")).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId("ai-chat-toggle"));
    expect(screen.getByTestId("ai-chat-sidebar")).toBeInTheDocument();
  });
});
