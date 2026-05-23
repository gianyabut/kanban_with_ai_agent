import { render, screen, act, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToastProvider, useToast } from "@/components/Toast";

const AddToastButton = ({
  message,
  type,
}: {
  message: string;
  type?: "success" | "error" | "info";
}) => {
  const { addToast } = useToast();
  return (
    <button onClick={() => addToast(message, type)}>Add toast</button>
  );
};

const renderWithProvider = (ui: React.ReactNode) =>
  render(<ToastProvider>{ui}</ToastProvider>);

describe("Toast", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders toast when addToast called", async () => {
    renderWithProvider(<AddToastButton message="Hello toast" />);
    await userEvent.click(screen.getByRole("button", { name: "Add toast" }));
    expect(screen.getByText("Hello toast")).toBeInTheDocument();
  });

  it("renders toast container", () => {
    renderWithProvider(<AddToastButton message="Test" />);
    expect(screen.getByTestId("toast-container")).toBeInTheDocument();
  });

  it("applies error styling for error type", async () => {
    renderWithProvider(<AddToastButton message="Oops" type="error" />);
    await userEvent.click(screen.getByRole("button", { name: "Add toast" }));
    const toast = screen.getByRole("status");
    expect(toast.className).toMatch(/red/);
  });

  it("applies success styling for success type", async () => {
    renderWithProvider(<AddToastButton message="Done" type="success" />);
    await userEvent.click(screen.getByRole("button", { name: "Add toast" }));
    const toast = screen.getByRole("status");
    expect(toast.className).toMatch(/green/);
  });

  it("dismisses toast on button click", async () => {
    renderWithProvider(<AddToastButton message="Dismiss me" />);
    await userEvent.click(screen.getByRole("button", { name: "Add toast" }));
    expect(screen.getByText("Dismiss me")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Dismiss notification" }));
    expect(screen.queryByText("Dismiss me")).not.toBeInTheDocument();
  });

  it("auto-dismisses after 4 seconds", () => {
    vi.useFakeTimers();
    renderWithProvider(<AddToastButton message="Auto-gone" />);

    // fireEvent is synchronous and works with fake timers
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Add toast" }));
    });
    expect(screen.getByText("Auto-gone")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(screen.queryByText("Auto-gone")).not.toBeInTheDocument();
  });

  it("stacks multiple toasts", async () => {
    renderWithProvider(
      <>
        <AddToastButton message="Toast 1" />
        <AddToastButton message="Toast 2" />
      </>
    );
    const buttons = screen.getAllByRole("button", { name: "Add toast" });
    await userEvent.click(buttons[0]);
    await userEvent.click(buttons[1]);
    expect(screen.getByText("Toast 1")).toBeInTheDocument();
    expect(screen.getByText("Toast 2")).toBeInTheDocument();
  });

  it("useToast returns no-op outside provider", () => {
    const Component = () => {
      const { addToast } = useToast();
      return <button onClick={() => addToast("test")}>Add</button>;
    };
    render(<Component />);
    expect(screen.getByRole("button")).toBeInTheDocument();
  });
});
