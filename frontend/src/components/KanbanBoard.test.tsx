import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { KanbanBoard } from "@/components/KanbanBoard";
import { initialData } from "@/lib/kanban";

vi.mock("@/lib/api", () => ({
  fetchBoard: vi.fn(),
  saveBoard: vi.fn(),
}));

import { fetchBoard, saveBoard } from "@/lib/api";

const getFirstColumn = () => screen.getAllByTestId(/column-/i)[0];

const defaultProps = {
  username: "user",
  boardId: 1,
  onLogout: vi.fn(),
  onBackToBoards: vi.fn(),
};

const mockBoardLoaded = () => {
  vi.mocked(fetchBoard).mockResolvedValue(initialData);
  vi.mocked(saveBoard).mockImplementation(async (_id, board) => board);
};

describe("KanbanBoard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockBoardLoaded();
  });

  it("renders five columns after loading", async () => {
    render(<KanbanBoard {...defaultProps} />);
    await waitFor(() => {
      expect(screen.getAllByTestId(/column-/i)).toHaveLength(5);
    });
    expect(fetchBoard).toHaveBeenCalledWith(1);
    expect(screen.getByTestId("ai-chat-sidebar")).toBeInTheDocument();
  });

  it("renames a column and saves", async () => {
    render(<KanbanBoard {...defaultProps} />);
    await waitFor(() => expect(screen.getAllByTestId(/column-/i)).toHaveLength(5));

    const column = getFirstColumn();
    const input = within(column).getByLabelText("Column title");
    await userEvent.clear(input);
    await userEvent.type(input, "New Name");

    await waitFor(() => expect(saveBoard).toHaveBeenCalled());
  });

  it("adds and removes a card", async () => {
    render(<KanbanBoard {...defaultProps} />);
    await waitFor(() => expect(screen.getAllByTestId(/column-/i)).toHaveLength(5));

    const column = getFirstColumn();
    await userEvent.click(
      within(column).getByRole("button", { name: /add a card/i })
    );
    await userEvent.type(
      within(column).getByPlaceholderText(/card title/i),
      "New card"
    );
    await userEvent.type(
      within(column).getByPlaceholderText(/details/i),
      "Notes"
    );
    await userEvent.click(
      within(column).getByRole("button", { name: /add card/i })
    );

    await waitFor(() => expect(saveBoard).toHaveBeenCalled());
    expect(within(column).getByText("New card")).toBeInTheDocument();

    await userEvent.click(
      within(column).getByRole("button", { name: /remove new card/i })
    );
    await waitFor(() =>
      expect(within(column).queryByText("New card")).not.toBeInTheDocument()
    );
  });
});
