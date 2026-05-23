import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RegisterForm } from "@/components/RegisterForm";

const defaultProps = {
  onRegister: vi.fn(),
  onShowLogin: vi.fn(),
};

describe("RegisterForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the registration form", () => {
    render(<RegisterForm {...defaultProps} />);
    expect(screen.getByRole("heading", { name: "Create an account" })).toBeInTheDocument();
    expect(screen.getByLabelText("Username")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByLabelText("Confirm Password")).toBeInTheDocument();
  });

  it("calls onRegister with correct credentials", async () => {
    defaultProps.onRegister.mockResolvedValue(undefined);
    render(<RegisterForm {...defaultProps} />);
    await userEvent.type(screen.getByLabelText("Username"), "alice");
    await userEvent.type(screen.getByLabelText("Password"), "securepass1");
    await userEvent.type(screen.getByLabelText("Confirm Password"), "securepass1");
    await userEvent.click(screen.getByRole("button", { name: /create account/i }));
    await waitFor(() => {
      expect(defaultProps.onRegister).toHaveBeenCalledWith("alice", "securepass1");
    });
  });

  it("shows error when passwords do not match", async () => {
    render(<RegisterForm {...defaultProps} />);
    await userEvent.type(screen.getByLabelText("Username"), "alice");
    await userEvent.type(screen.getByLabelText("Password"), "securepass1");
    await userEvent.type(screen.getByLabelText("Confirm Password"), "different1");
    await userEvent.click(screen.getByRole("button", { name: /create account/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/do not match/i);
    expect(defaultProps.onRegister).not.toHaveBeenCalled();
  });

  it("shows error when password is too short", async () => {
    render(<RegisterForm {...defaultProps} />);
    await userEvent.type(screen.getByLabelText("Username"), "alice");
    await userEvent.type(screen.getByLabelText("Password"), "short");
    await userEvent.type(screen.getByLabelText("Confirm Password"), "short");
    await userEvent.click(screen.getByRole("button", { name: /create account/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/8 characters/i);
  });

  it("shows server error on failed registration", async () => {
    defaultProps.onRegister.mockRejectedValue(new Error("Username already taken"));
    render(<RegisterForm {...defaultProps} />);
    await userEvent.type(screen.getByLabelText("Username"), "user");
    await userEvent.type(screen.getByLabelText("Password"), "securepass1");
    await userEvent.type(screen.getByLabelText("Confirm Password"), "securepass1");
    await userEvent.click(screen.getByRole("button", { name: /create account/i }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Username already taken");
    });
  });

  it("calls onShowLogin when sign in link is clicked", async () => {
    render(<RegisterForm {...defaultProps} />);
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(defaultProps.onShowLogin).toHaveBeenCalled();
  });
});
