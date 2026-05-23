import { render, screen, waitFor } from "@testing-library/react";
import { ActivityFeed } from "@/components/ActivityFeed";
import * as api from "@/lib/api";

vi.mock("@/lib/api", () => ({
  fetchActivity: vi.fn(),
}));

const mockEntries: api.ActivityEntry[] = [
  {
    id: 1,
    board_id: 5,
    username: "alice",
    action: "column_added",
    target_type: "column",
    target_id: "col-abc",
    target_name: "Sprint 1",
    extra: null,
    created_at: "2026-01-01T12:00:00",
  },
  {
    id: 2,
    board_id: 5,
    username: "bob",
    action: "member_added",
    target_type: "member",
    target_id: null,
    target_name: "charlie",
    extra: null,
    created_at: "2026-01-01T11:00:00",
  },
];

describe("ActivityFeed", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows loading state initially", () => {
    vi.mocked(api.fetchActivity).mockImplementation(
      () => new Promise(() => {})
    );
    render(<ActivityFeed boardId={5} />);
    expect(screen.getByLabelText("Loading activity")).toBeInTheDocument();
  });

  it("shows activity entries after loading", async () => {
    vi.mocked(api.fetchActivity).mockResolvedValue(mockEntries);
    render(<ActivityFeed boardId={5} />);
    await waitFor(() =>
      expect(screen.getByTestId("activity-1")).toBeInTheDocument()
    );
    expect(screen.getByText("alice")).toBeInTheDocument();
    expect(screen.getByText(/added column "Sprint 1"/)).toBeInTheDocument();
  });

  it("shows member added activity", async () => {
    vi.mocked(api.fetchActivity).mockResolvedValue(mockEntries);
    render(<ActivityFeed boardId={5} />);
    await waitFor(() => screen.getByTestId("activity-2"));
    expect(screen.getByText(/added charlie as member/)).toBeInTheDocument();
  });

  it("shows empty state when no activities", async () => {
    vi.mocked(api.fetchActivity).mockResolvedValue([]);
    render(<ActivityFeed boardId={5} />);
    await waitFor(() =>
      expect(screen.getByText(/no activity yet/i)).toBeInTheDocument()
    );
  });

  it("shows error when fetch fails", async () => {
    vi.mocked(api.fetchActivity).mockRejectedValue(new Error("Failed to load activity"));
    render(<ActivityFeed boardId={5} />);
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Failed to load activity")
    );
  });

  it("shows board_renamed activity", async () => {
    const entries: api.ActivityEntry[] = [{
      id: 3,
      board_id: 5,
      username: "admin",
      action: "board_renamed",
      target_type: null,
      target_id: null,
      target_name: "New Board Name",
      extra: null,
      created_at: "2026-01-02T10:00:00",
    }];
    vi.mocked(api.fetchActivity).mockResolvedValue(entries);
    render(<ActivityFeed boardId={5} />);
    await waitFor(() => screen.getByText(/renamed board to "New Board Name"/));
  });

  it("calls fetchActivity with board id", async () => {
    vi.mocked(api.fetchActivity).mockResolvedValue([]);
    render(<ActivityFeed boardId={42} />);
    await waitFor(() => expect(api.fetchActivity).toHaveBeenCalledWith(42));
  });
});
