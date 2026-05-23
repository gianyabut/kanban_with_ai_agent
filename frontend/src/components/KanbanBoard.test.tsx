import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { KanbanBoard } from "@/components/KanbanBoard";
import { initialData } from "@/lib/kanban";

vi.mock("@/lib/api", () => ({
  fetchBoard: vi.fn(),
  saveBoard: vi.fn(),
  addColumn: vi.fn(),
  deleteColumn: vi.fn(),
  fetchComments: vi.fn(),
  fetchMembers: vi.fn(),
  fetchActivity: vi.fn(),
}));

import { fetchBoard, saveBoard, addColumn, deleteColumn, fetchComments, fetchMembers, fetchActivity } from "@/lib/api";

const getFirstColumn = () => screen.getAllByTestId(/^column-/)[0];

const defaultProps = {
  username: "user",
  boardId: 1,
  boardName: "My Board",
  onLogout: vi.fn(),
  onBackToBoards: vi.fn(),
};

const mockBoardLoaded = () => {
  vi.mocked(fetchBoard).mockResolvedValue(initialData);
  vi.mocked(saveBoard).mockImplementation(async (_id, board) => board);
  vi.mocked(fetchComments).mockResolvedValue([]);
  vi.mocked(fetchMembers).mockResolvedValue([]);
  vi.mocked(fetchActivity).mockResolvedValue([]);
};

describe("KanbanBoard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockBoardLoaded();
  });

  it("renders five columns after loading", async () => {
    render(<KanbanBoard {...defaultProps} />);
    await waitFor(() => {
      expect(screen.getAllByTestId(/^column-/)).toHaveLength(5);
    });
    expect(fetchBoard).toHaveBeenCalledWith(1);
    expect(screen.getByTestId("ai-chat-sidebar")).toBeInTheDocument();
  });

  it("renames a column and saves", async () => {
    render(<KanbanBoard {...defaultProps} />);
    await waitFor(() => expect(screen.getAllByTestId(/^column-/)).toHaveLength(5));

    const column = getFirstColumn();
    const input = within(column).getByLabelText("Column title");
    await userEvent.clear(input);
    await userEvent.type(input, "New Name");

    await waitFor(() => expect(saveBoard).toHaveBeenCalled());
  });

  it("renders filter bar", async () => {
    render(<KanbanBoard {...defaultProps} />);
    await waitFor(() => expect(screen.getAllByTestId(/^column-/)).toHaveLength(5));
    expect(screen.getByTestId("board-filter-bar")).toBeInTheDocument();
    expect(screen.getByLabelText("Search cards")).toBeInTheDocument();
  });

  it("filters cards by search text", async () => {
    render(<KanbanBoard {...defaultProps} />);
    await waitFor(() => expect(screen.getAllByTestId(/^column-/)).toHaveLength(5));

    // "Align roadmap themes" is in initialData
    expect(screen.getByText("Align roadmap themes")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Search cards"), "Align");
    expect(screen.getByText("Align roadmap themes")).toBeInTheDocument();
    // "Gather customer signals" should be hidden
    expect(screen.queryByText("Gather customer signals")).not.toBeInTheDocument();
  });

  it("shows activity panel when Activity button clicked", async () => {
    render(<KanbanBoard {...defaultProps} />);
    await waitFor(() => expect(screen.getAllByTestId(/^column-/)).toHaveLength(5));
    await userEvent.click(screen.getByTestId("activity-toggle-btn"));
    expect(screen.getByTestId("activity-panel")).toBeInTheDocument();
  });

  it("filters cards to unassigned when unassigned filter selected", async () => {
    const boardWithAssigned = {
      ...initialData,
      cards: {
        ...initialData.cards,
        "card-1": { ...initialData.cards["card-1"], assignee: "user" },
      },
    };
    vi.mocked(fetchBoard).mockResolvedValue(boardWithAssigned);
    render(<KanbanBoard {...defaultProps} />);
    await waitFor(() => expect(screen.getAllByTestId(/^column-/)).toHaveLength(5));

    // card-1 "Align roadmap themes" has assignee "user", card-2 "Gather customer signals" is unassigned
    expect(screen.getByText("Align roadmap themes")).toBeInTheDocument();
    expect(screen.getByText("Gather customer signals")).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText("Filter by assignee"), "unassigned");
    expect(screen.queryByText("Align roadmap themes")).not.toBeInTheDocument();
    expect(screen.getByText("Gather customer signals")).toBeInTheDocument();
  });

  it("shows board name in header", async () => {
    render(<KanbanBoard {...defaultProps} />);
    await waitFor(() => expect(screen.getAllByTestId(/^column-/)).toHaveLength(5));
    expect(screen.getByRole("heading", { name: "My Board" })).toBeInTheDocument();
  });

  it("adds a column via the Add Column panel", async () => {
    const newBoard = {
      ...initialData,
      columns: [...initialData.columns, { id: "col-new", title: "Extra", cardIds: [] }],
    };
    vi.mocked(addColumn).mockResolvedValue(newBoard);
    render(<KanbanBoard {...defaultProps} />);
    await waitFor(() => expect(screen.getAllByTestId(/^column-/)).toHaveLength(5));

    await userEvent.type(screen.getByLabelText("New column name"), "Extra");
    await userEvent.click(screen.getByTestId("add-column-btn"));

    await waitFor(() => expect(addColumn).toHaveBeenCalledWith(1, "Extra"));
    expect(screen.getAllByTestId(/^column-/)).toHaveLength(6);
  });

  it("deletes a column", async () => {
    const newBoard = {
      ...initialData,
      columns: initialData.columns.slice(1),
    };
    vi.mocked(deleteColumn).mockResolvedValue(newBoard);
    render(<KanbanBoard {...defaultProps} />);
    await waitFor(() => expect(screen.getAllByTestId(/^column-/)).toHaveLength(5));

    const firstColumn = getFirstColumn();
    await userEvent.click(within(firstColumn).getByRole("button", { name: /delete column/i }));

    await waitFor(() => expect(deleteColumn).toHaveBeenCalledWith(1, "col-backlog"));
    expect(screen.getAllByTestId(/^column-/)).toHaveLength(4);
  });

  it("opens and saves card edit modal", async () => {
    render(<KanbanBoard {...defaultProps} />);
    await waitFor(() => expect(screen.getAllByTestId(/^column-/)).toHaveLength(5));

    const firstCard = screen.getAllByRole("button", { name: /edit /i })[0];
    await userEvent.click(firstCard);
    expect(screen.getByRole("dialog", { name: /edit card/i })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(screen.queryByRole("dialog", { name: /edit card/i })).not.toBeInTheDocument();
  });

  it("adds and removes a card", async () => {
    render(<KanbanBoard {...defaultProps} />);
    await waitFor(() => expect(screen.getAllByTestId(/^column-/)).toHaveLength(5));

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
