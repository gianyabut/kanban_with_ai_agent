import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BoardFilterBar, DEFAULT_FILTER } from "@/components/BoardFilterBar";

describe("BoardFilterBar", () => {
  it("renders search input, priority filter, and overdue checkbox", () => {
    render(<BoardFilterBar filter={DEFAULT_FILTER} onChange={() => {}} />);
    expect(screen.getByLabelText("Search cards")).toBeInTheDocument();
    expect(screen.getByLabelText("Filter by priority")).toBeInTheDocument();
    expect(screen.getByLabelText("Show overdue only")).toBeInTheDocument();
  });

  it("does not show clear button when filter is default", () => {
    render(<BoardFilterBar filter={DEFAULT_FILTER} onChange={() => {}} />);
    expect(screen.queryByRole("button", { name: /clear/i })).not.toBeInTheDocument();
  });

  it("shows clear button when search is active", () => {
    render(
      <BoardFilterBar filter={{ ...DEFAULT_FILTER, search: "test" }} onChange={() => {}} />
    );
    expect(screen.getByRole("button", { name: /clear/i })).toBeInTheDocument();
  });

  it("shows clear button when priority filter is active", () => {
    render(
      <BoardFilterBar filter={{ ...DEFAULT_FILTER, priority: "high" }} onChange={() => {}} />
    );
    expect(screen.getByRole("button", { name: /clear/i })).toBeInTheDocument();
  });

  it("shows clear button when overdue is active", () => {
    render(
      <BoardFilterBar filter={{ ...DEFAULT_FILTER, overdue: true }} onChange={() => {}} />
    );
    expect(screen.getByRole("button", { name: /clear/i })).toBeInTheDocument();
  });

  it("calls onChange with updated search", async () => {
    const onChange = vi.fn();
    render(<BoardFilterBar filter={DEFAULT_FILTER} onChange={onChange} />);
    await userEvent.type(screen.getByLabelText("Search cards"), "task");
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ search: "t" }));
  });

  it("calls onChange with updated priority", async () => {
    const onChange = vi.fn();
    render(<BoardFilterBar filter={DEFAULT_FILTER} onChange={onChange} />);
    await userEvent.selectOptions(screen.getByLabelText("Filter by priority"), "high");
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ priority: "high" }));
  });

  it("calls onChange with updated overdue", async () => {
    const onChange = vi.fn();
    render(<BoardFilterBar filter={DEFAULT_FILTER} onChange={onChange} />);
    await userEvent.click(screen.getByLabelText("Show overdue only"));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ overdue: true }));
  });

  it("calls onChange with DEFAULT_FILTER when clear is clicked", async () => {
    const onChange = vi.fn();
    render(
      <BoardFilterBar
        filter={{ search: "test", priority: "high", overdue: true, assignee: "all", label: "all" }}
        onChange={onChange}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: /clear/i }));
    expect(onChange).toHaveBeenCalledWith(DEFAULT_FILTER);
  });

  it("does not show assignee filter when currentUsername is not provided", () => {
    render(<BoardFilterBar filter={DEFAULT_FILTER} onChange={() => {}} />);
    expect(screen.queryByLabelText("Filter by assignee")).not.toBeInTheDocument();
  });

  it("shows assignee filter when currentUsername is provided", () => {
    render(<BoardFilterBar filter={DEFAULT_FILTER} onChange={() => {}} currentUsername="alice" />);
    expect(screen.getByLabelText("Filter by assignee")).toBeInTheDocument();
  });

  it("calls onChange with mine assignee filter", async () => {
    const onChange = vi.fn();
    render(<BoardFilterBar filter={DEFAULT_FILTER} onChange={onChange} currentUsername="alice" />);
    await userEvent.selectOptions(screen.getByLabelText("Filter by assignee"), "mine");
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ assignee: "mine" }));
  });

  it("calls onChange with unassigned filter", async () => {
    const onChange = vi.fn();
    render(<BoardFilterBar filter={DEFAULT_FILTER} onChange={onChange} currentUsername="alice" />);
    await userEvent.selectOptions(screen.getByLabelText("Filter by assignee"), "unassigned");
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ assignee: "unassigned" }));
  });

  it("shows clear button when assignee filter is active", () => {
    render(
      <BoardFilterBar
        filter={{ ...DEFAULT_FILTER, assignee: "mine" }}
        onChange={() => {}}
        currentUsername="alice"
      />
    );
    expect(screen.getByRole("button", { name: /clear/i })).toBeInTheDocument();
  });

  it("shows label filter dropdown", () => {
    render(<BoardFilterBar filter={DEFAULT_FILTER} onChange={() => {}} />);
    expect(screen.getByLabelText("Filter by label")).toBeInTheDocument();
  });

  it("calls onChange with selected label", async () => {
    const onChange = vi.fn();
    render(<BoardFilterBar filter={DEFAULT_FILTER} onChange={onChange} />);
    await userEvent.selectOptions(screen.getByLabelText("Filter by label"), "bug");
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ label: "bug" }));
  });

  it("shows clear button when label filter is active", () => {
    render(<BoardFilterBar filter={{ ...DEFAULT_FILTER, label: "bug" }} onChange={() => {}} />);
    expect(screen.getByRole("button", { name: /clear/i })).toBeInTheDocument();
  });
});
