import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CardDetailModal } from "@/components/CardDetailModal";
import type { Card } from "@/lib/kanban";
import * as api from "@/lib/api";

vi.mock("@/lib/api", () => ({
  fetchComments: vi.fn(),
  addComment: vi.fn(),
  deleteComment: vi.fn(),
  fetchMembers: vi.fn(),
}));

const baseCard: Card = {
  id: "card-1",
  title: "Original title",
  details: "Original details",
  priority: "none",
  due_date: null,
  assignee: null,
  labels: [],
};

const mockComment: api.Comment = {
  id: 1,
  card_id: "card-1",
  board_id: 10,
  username: "user",
  content: "Test comment",
  created_at: "2025-01-01T12:00:00",
};

describe("CardDetailModal", () => {
  beforeEach(() => {
    vi.mocked(api.fetchComments).mockResolvedValue([]);
    vi.mocked(api.addComment).mockResolvedValue(mockComment);
    vi.mocked(api.deleteComment).mockResolvedValue(undefined);
    vi.mocked(api.fetchMembers).mockResolvedValue([
      { username: "user", role: "owner" },
      { username: "alice", role: "editor" },
    ]);
  });

  it("renders with pre-filled fields", () => {
    render(<CardDetailModal card={baseCard} onSave={() => {}} onClose={() => {}} />);
    expect(screen.getByDisplayValue("Original title")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Original details")).toBeInTheDocument();
  });

  it("calls onClose when Cancel is clicked", async () => {
    const onClose = vi.fn();
    render(<CardDetailModal card={baseCard} onSave={() => {}} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it("calls onClose when X button is clicked", async () => {
    const onClose = vi.fn();
    render(<CardDetailModal card={baseCard} onSave={() => {}} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: /close/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it("calls onClose when backdrop is clicked", async () => {
    const onClose = vi.fn();
    render(<CardDetailModal card={baseCard} onSave={() => {}} onClose={onClose} />);
    const backdrop = screen.getByRole("dialog");
    await userEvent.click(backdrop);
    expect(onClose).toHaveBeenCalled();
  });

  it("calls onClose on Escape key", async () => {
    const onClose = vi.fn();
    render(<CardDetailModal card={baseCard} onSave={() => {}} onClose={onClose} />);
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });

  it("saves updated card on submit", async () => {
    const onSave = vi.fn();
    const onClose = vi.fn();
    render(<CardDetailModal card={baseCard} onSave={onSave} onClose={onClose} />);

    const titleInput = screen.getByLabelText(/title/i);
    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, "Updated title");

    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ id: "card-1", title: "Updated title" })
    );
    expect(onClose).toHaveBeenCalled();
  });

  it("does not save when title is empty", async () => {
    const onSave = vi.fn();
    render(<CardDetailModal card={baseCard} onSave={onSave} onClose={() => {}} />);
    const titleInput = screen.getByLabelText(/title/i);
    await userEvent.clear(titleInput);
    await userEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(onSave).not.toHaveBeenCalled();
  });

  it("allows changing priority", async () => {
    const onSave = vi.fn();
    render(<CardDetailModal card={baseCard} onSave={onSave} onClose={() => {}} />);
    await userEvent.selectOptions(screen.getByLabelText(/priority/i), "high");
    await userEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ priority: "high" }));
  });

  it("allows setting a due date", async () => {
    const onSave = vi.fn();
    render(<CardDetailModal card={baseCard} onSave={onSave} onClose={() => {}} />);
    const dateInput = screen.getByLabelText(/due date/i);
    await userEvent.type(dateInput, "2030-12-31");
    await userEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ due_date: "2030-12-31" }));
  });

  it("allows selecting an assignee when boardId is provided", async () => {
    const onSave = vi.fn();
    render(
      <CardDetailModal
        card={baseCard}
        boardId={10}
        username="user"
        onSave={onSave}
        onClose={() => {}}
      />
    );
    await waitFor(() =>
      expect(screen.getByLabelText(/assignee/i)).toBeInTheDocument()
    );
    await userEvent.selectOptions(screen.getByLabelText(/assignee/i), "alice");
    await userEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ assignee: "alice" }));
  });

  it("clears due date when input is cleared", async () => {
    const cardWithDate: Card = { ...baseCard, due_date: "2030-01-01" };
    const onSave = vi.fn();
    render(<CardDetailModal card={cardWithDate} onSave={onSave} onClose={() => {}} />);
    const dateInput = screen.getByLabelText(/due date/i);
    await userEvent.clear(dateInput);
    await userEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ due_date: null }));
  });

  describe("comments", () => {
    it("does not show comments section without boardId", () => {
      render(<CardDetailModal card={baseCard} onSave={() => {}} onClose={() => {}} />);
      expect(screen.queryByLabelText("New comment")).not.toBeInTheDocument();
    });

    it("shows comments section when boardId is provided", async () => {
      render(
        <CardDetailModal
          card={baseCard}
          boardId={10}
          username="user"
          onSave={() => {}}
          onClose={() => {}}
        />
      );
      expect(screen.getByLabelText("New comment")).toBeInTheDocument();
      await waitFor(() => expect(api.fetchComments).toHaveBeenCalledWith(10, "card-1"));
    });

    it("loads and displays existing comments", async () => {
      vi.mocked(api.fetchComments).mockResolvedValue([mockComment]);
      render(
        <CardDetailModal
          card={baseCard}
          boardId={10}
          username="user"
          onSave={() => {}}
          onClose={() => {}}
        />
      );
      await waitFor(() => expect(screen.getByText("Test comment")).toBeInTheDocument());
      // Comment author "user" appears in the comment item
      const commentEl = screen.getByTestId("comment-1");
      expect(commentEl).toHaveTextContent("user");
    });

    it("adds a new comment", async () => {
      render(
        <CardDetailModal
          card={baseCard}
          boardId={10}
          username="user"
          onSave={() => {}}
          onClose={() => {}}
        />
      );
      const input = screen.getByLabelText("New comment");
      await userEvent.type(input, "Test comment");
      await userEvent.click(screen.getByRole("button", { name: /post/i }));
      await waitFor(() =>
        expect(api.addComment).toHaveBeenCalledWith(10, "card-1", "Test comment")
      );
      await waitFor(() => expect(screen.getByText("Test comment")).toBeInTheDocument());
    });

    it("shows delete button only for own comments", async () => {
      vi.mocked(api.fetchComments).mockResolvedValue([
        mockComment,
        { ...mockComment, id: 2, username: "other" },
      ]);
      render(
        <CardDetailModal
          card={baseCard}
          boardId={10}
          username="user"
          onSave={() => {}}
          onClose={() => {}}
        />
      );
      await waitFor(() => expect(screen.getByTestId("comment-1")).toBeInTheDocument());
      const ownComment = screen.getByTestId("comment-1");
      const otherComment = screen.getByTestId("comment-2");
      expect(ownComment.querySelector("[aria-label]")).toBeTruthy();
      expect(
        otherComment.querySelector('[aria-label^="Delete comment"]')
      ).toBeNull();
    });

    it("deletes a comment when delete button is clicked", async () => {
      vi.mocked(api.fetchComments).mockResolvedValue([mockComment]);
      render(
        <CardDetailModal
          card={baseCard}
          boardId={10}
          username="user"
          onSave={() => {}}
          onClose={() => {}}
        />
      );
      await waitFor(() => expect(screen.getByText("Test comment")).toBeInTheDocument());
      const deleteBtn = screen.getByRole("button", { name: /delete comment/i });
      await userEvent.click(deleteBtn);
      await waitFor(() =>
        expect(api.deleteComment).toHaveBeenCalledWith(10, "card-1", 1)
      );
      await waitFor(() => expect(screen.queryByText("Test comment")).not.toBeInTheDocument());
    });

    it("shows error when adding comment fails", async () => {
      vi.mocked(api.addComment).mockRejectedValue(new Error("Failed to add comment"));
      render(
        <CardDetailModal
          card={baseCard}
          boardId={10}
          username="user"
          onSave={() => {}}
          onClose={() => {}}
        />
      );
      const input = screen.getByLabelText("New comment");
      await userEvent.type(input, "Bad comment");
      await userEvent.click(screen.getByRole("button", { name: /post/i }));
      await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Failed to add comment"));
    });
  });

  describe("labels", () => {
    it("renders all label options", () => {
      render(<CardDetailModal card={baseCard} onSave={() => {}} onClose={() => {}} />);
      expect(screen.getByLabelText("Label: Bug")).toBeInTheDocument();
      expect(screen.getByLabelText("Label: Feature")).toBeInTheDocument();
      expect(screen.getByLabelText("Label: Urgent")).toBeInTheDocument();
    });

    it("pre-checks labels from card", () => {
      const card = { ...baseCard, labels: ["bug", "feature"] };
      render(<CardDetailModal card={card} onSave={() => {}} onClose={() => {}} />);
      expect((screen.getByLabelText("Label: Bug") as HTMLInputElement).checked).toBe(true);
      expect((screen.getByLabelText("Label: Feature") as HTMLInputElement).checked).toBe(true);
      expect((screen.getByLabelText("Label: Urgent") as HTMLInputElement).checked).toBe(false);
    });

    it("saves selected labels on submit", async () => {
      const onSave = vi.fn();
      render(<CardDetailModal card={baseCard} onSave={onSave} onClose={() => {}} />);
      await userEvent.click(screen.getByLabelText("Label: Bug"));
      await userEvent.click(screen.getByLabelText("Label: Urgent"));
      await userEvent.click(screen.getByRole("button", { name: /save/i }));
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({ labels: expect.arrayContaining(["bug", "urgent"]) })
      );
    });

    it("removes a label when unchecked", async () => {
      const card = { ...baseCard, labels: ["bug"] };
      const onSave = vi.fn();
      render(<CardDetailModal card={card} onSave={onSave} onClose={() => {}} />);
      await userEvent.click(screen.getByLabelText("Label: Bug"));
      await userEvent.click(screen.getByRole("button", { name: /save/i }));
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({ labels: [] })
      );
    });
  });
});
