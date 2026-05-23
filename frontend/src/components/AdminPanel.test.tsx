import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AdminPanel } from "@/components/AdminPanel";
import * as api from "@/lib/api";

vi.mock("@/lib/api", () => ({
  fetchAdminUsers: vi.fn(),
  patchAdminUser: vi.fn(),
  deleteAdminUser: vi.fn(),
}));

const mockUsers: api.AdminUser[] = [
  { username: "admin", is_admin: true, created_at: "2025-01-01T00:00:00" },
  { username: "alice", is_admin: false, created_at: "2025-06-01T00:00:00" },
  { username: "bob", is_admin: false, created_at: "2025-07-01T00:00:00" },
];

const defaultProps = {
  currentUsername: "admin",
  onClose: vi.fn(),
};

describe("AdminPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.fetchAdminUsers).mockResolvedValue(mockUsers);
  });

  it("renders user list after loading", async () => {
    render(<AdminPanel {...defaultProps} />);
    await waitFor(() => {
      expect(screen.getByText("alice")).toBeInTheDocument();
      expect(screen.getByText("bob")).toBeInTheDocument();
    });
  });

  it("shows (you) badge next to current user", async () => {
    render(<AdminPanel {...defaultProps} />);
    await waitFor(() => screen.getByText("admin"));
    expect(screen.getByText("(you)")).toBeInTheDocument();
  });

  it("shows Admin badge for admin users", async () => {
    render(<AdminPanel {...defaultProps} />);
    await waitFor(() => screen.getByText("admin"));
    expect(screen.getByText("Admin")).toBeInTheDocument();
  });

  it("does not show action buttons for current user", async () => {
    render(<AdminPanel {...defaultProps} />);
    await waitFor(() => screen.getByText("alice"));
    const adminRow = screen.getByTestId("admin-user-admin");
    expect(adminRow.querySelector("button")).toBeNull();
  });

  it("shows Make admin button for non-admin users", async () => {
    render(<AdminPanel {...defaultProps} />);
    await waitFor(() => screen.getByText("alice"));
    expect(screen.getByRole("button", { name: /make alice admin/i })).toBeInTheDocument();
  });

  it("shows Revoke admin button for admin users", async () => {
    const usersWithAdmin = [
      ...mockUsers.slice(0, 1),
      { username: "carol", is_admin: true, created_at: "2025-08-01T00:00:00" },
    ];
    vi.mocked(api.fetchAdminUsers).mockResolvedValue(usersWithAdmin);
    render(<AdminPanel {...defaultProps} />);
    await waitFor(() => screen.getByText("carol"));
    expect(screen.getByRole("button", { name: /remove admin from carol/i })).toBeInTheDocument();
  });

  it("toggles admin status", async () => {
    vi.mocked(api.patchAdminUser).mockResolvedValue({
      username: "alice",
      is_admin: true,
      created_at: "2025-06-01T00:00:00",
    });
    render(<AdminPanel {...defaultProps} />);
    await waitFor(() => screen.getByRole("button", { name: /make alice admin/i }));
    await userEvent.click(screen.getByRole("button", { name: /make alice admin/i }));
    await waitFor(() => {
      expect(api.patchAdminUser).toHaveBeenCalledWith("alice", true);
    });
  });

  it("shows delete button for other users", async () => {
    render(<AdminPanel {...defaultProps} />);
    await waitFor(() => screen.getByText("alice"));
    expect(screen.getByRole("button", { name: /delete alice/i })).toBeInTheDocument();
  });

  it("shows confirm/cancel after delete click", async () => {
    render(<AdminPanel {...defaultProps} />);
    await waitFor(() => screen.getByRole("button", { name: /delete alice/i }));
    await userEvent.click(screen.getByRole("button", { name: /delete alice/i }));
    expect(screen.getByRole("button", { name: /confirm delete alice/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /cancel/i })).toBeInTheDocument();
  });

  it("cancels delete when Cancel clicked", async () => {
    render(<AdminPanel {...defaultProps} />);
    await waitFor(() => screen.getByRole("button", { name: /delete alice/i }));
    await userEvent.click(screen.getByRole("button", { name: /delete alice/i }));
    await userEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(screen.queryByRole("button", { name: /confirm delete alice/i })).not.toBeInTheDocument();
  });

  it("deletes user after confirmation", async () => {
    vi.mocked(api.deleteAdminUser).mockResolvedValue(undefined);
    render(<AdminPanel {...defaultProps} />);
    await waitFor(() => screen.getByRole("button", { name: /delete alice/i }));
    await userEvent.click(screen.getByRole("button", { name: /delete alice/i }));
    await userEvent.click(screen.getByRole("button", { name: /confirm delete alice/i }));
    await waitFor(() => {
      expect(api.deleteAdminUser).toHaveBeenCalledWith("alice");
      expect(screen.queryByText("alice")).not.toBeInTheDocument();
    });
  });

  it("shows error when fetchAdminUsers fails", async () => {
    vi.mocked(api.fetchAdminUsers).mockRejectedValue(new Error("Admin access required"));
    render(<AdminPanel {...defaultProps} />);
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Admin access required")
    );
  });

  it("closes when Escape is pressed", async () => {
    render(<AdminPanel {...defaultProps} />);
    await waitFor(() => screen.getByText("alice"));
    await userEvent.keyboard("{Escape}");
    expect(defaultProps.onClose).toHaveBeenCalled();
  });

  it("closes when overlay backdrop clicked", async () => {
    render(<AdminPanel {...defaultProps} />);
    await waitFor(() => screen.getByText("alice"));
    const dialog = screen.getByRole("dialog", { name: /admin panel/i });
    await userEvent.click(dialog);
    expect(defaultProps.onClose).toHaveBeenCalled();
  });

  it("shows user count", async () => {
    render(<AdminPanel {...defaultProps} />);
    await waitFor(() => screen.getByText(/3 registered users/i));
  });
});
