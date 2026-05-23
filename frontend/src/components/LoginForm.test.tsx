import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LoginForm } from "@/components/LoginForm";

describe("LoginForm", () => {
  it("shows validation error when fields are empty", async () => {
    const onLogin = vi.fn();
    const { container } = render(<LoginForm onLogin={onLogin} />);
    fireEvent.submit(container.querySelector("form")!);
    expect(screen.getByRole("alert")).toHaveTextContent(
      /enter username and password/i
    );
    expect(onLogin).not.toHaveBeenCalled();
  });

  it("submits credentials", async () => {
    const onLogin = vi.fn().mockResolvedValue(undefined);
    render(<LoginForm onLogin={onLogin} />);
    await userEvent.type(screen.getByLabelText("Username"), "user");
    await userEvent.type(screen.getByLabelText("Password"), "password");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(onLogin).toHaveBeenCalledWith("user", "password");
  });

  it("shows error when login fails", async () => {
    const onLogin = vi.fn().mockRejectedValue(new Error("Invalid credentials"));
    render(<LoginForm onLogin={onLogin} />);
    await userEvent.type(screen.getByLabelText("Username"), "user");
    await userEvent.type(screen.getByLabelText("Password"), "bad");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/invalid credentials/i);
  });

  it("shows create account link when onShowRegister is provided", async () => {
    const onShowRegister = vi.fn();
    render(<LoginForm onLogin={vi.fn()} onShowRegister={onShowRegister} />);
    await userEvent.click(screen.getByRole("button", { name: /create an account/i }));
    expect(onShowRegister).toHaveBeenCalled();
  });
});
