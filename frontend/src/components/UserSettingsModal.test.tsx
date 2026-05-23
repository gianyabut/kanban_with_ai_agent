import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UserSettingsModal } from "@/components/UserSettingsModal";

vi.mock("@/lib/api", () => ({
  changePassword: vi.fn(),
}));

import { changePassword } from "@/lib/api";

describe("UserSettingsModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders username and form fields", () => {
    render(<UserSettingsModal username="alice" onClose={() => {}} />);
    expect(screen.getByText("alice")).toBeInTheDocument();
    expect(screen.getByLabelText(/current password/i)).toBeInTheDocument();
    expect(screen.getByLabelText("New Password")).toBeInTheDocument();
    expect(screen.getByLabelText(/confirm new password/i)).toBeInTheDocument();
  });

  it("calls onClose when Close text button is clicked", async () => {
    const onClose = vi.fn();
    render(<UserSettingsModal username="alice" onClose={onClose} />);
    // Get the Close button (last button in the footer)
    const buttons = screen.getAllByRole("button");
    const closeBtn = buttons.find((b) => b.textContent === "Close");
    await userEvent.click(closeBtn!);
    expect(onClose).toHaveBeenCalled();
  });

  it("calls onClose when X icon button is clicked", async () => {
    const onClose = vi.fn();
    render(<UserSettingsModal username="alice" onClose={onClose} />);
    const closeButtons = screen.getAllByRole("button", { name: "Close" });
    // X button is the first one (in the header)
    await userEvent.click(closeButtons[0]);
    expect(onClose).toHaveBeenCalled();
  });

  it("calls onClose on Escape key", async () => {
    const onClose = vi.fn();
    render(<UserSettingsModal username="alice" onClose={onClose} />);
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });

  it("shows error when passwords do not match", async () => {
    render(<UserSettingsModal username="alice" onClose={() => {}} />);
    await userEvent.type(screen.getByLabelText(/current password/i), "oldpass");
    await userEvent.type(screen.getByLabelText("New Password"), "newpass1");
    await userEvent.type(screen.getByLabelText(/confirm new password/i), "different");
    await userEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/do not match/i);
    expect(changePassword).not.toHaveBeenCalled();
  });

  it("shows error when new password is too short", async () => {
    render(<UserSettingsModal username="alice" onClose={() => {}} />);
    await userEvent.type(screen.getByLabelText(/current password/i), "oldpass");
    await userEvent.type(screen.getByLabelText("New Password"), "short");
    await userEvent.type(screen.getByLabelText(/confirm new password/i), "short");
    await userEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/at least 8/i);
    expect(changePassword).not.toHaveBeenCalled();
  });

  it("shows success message on successful password change", async () => {
    vi.mocked(changePassword).mockResolvedValue(undefined);
    render(<UserSettingsModal username="alice" onClose={() => {}} />);
    await userEvent.type(screen.getByLabelText(/current password/i), "oldpass1");
    await userEvent.type(screen.getByLabelText("New Password"), "newpass123");
    await userEvent.type(screen.getByLabelText(/confirm new password/i), "newpass123");
    await userEvent.click(screen.getByRole("button", { name: /save/i }));
    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(/changed successfully/i);
    });
    expect(changePassword).toHaveBeenCalledWith("oldpass1", "newpass123");
  });

  it("shows API error on failure", async () => {
    vi.mocked(changePassword).mockRejectedValue(new Error("Current password is incorrect"));
    render(<UserSettingsModal username="alice" onClose={() => {}} />);
    await userEvent.type(screen.getByLabelText(/current password/i), "wrong");
    await userEvent.type(screen.getByLabelText("New Password"), "newpass123");
    await userEvent.type(screen.getByLabelText(/confirm new password/i), "newpass123");
    await userEvent.click(screen.getByRole("button", { name: /save/i }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/incorrect/i);
    });
  });
});
