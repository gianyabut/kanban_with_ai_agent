import { initialData } from "@/lib/kanban";
import {
  fetchBoard,
  fetchMe,
  login,
  logout,
  saveBoard,
  sendChat,
} from "@/lib/api";

describe("api", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  it("fetchMe returns null on 401", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 401,
      ok: false,
    } as Response);
    await expect(fetchMe()).resolves.toBeNull();
  });

  it("fetchMe returns user on success", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => ({ username: "user" }),
    } as Response);
    await expect(fetchMe()).resolves.toEqual({ username: "user" });
  });

  it("login throws on invalid credentials", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 401,
      ok: false,
    } as Response);
    await expect(login("user", "bad")).rejects.toThrow(/invalid credentials/i);
  });

  it("logout calls the logout endpoint", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 200,
      ok: true,
    } as Response);
    await logout();
    expect(fetch).toHaveBeenCalledWith(
      "/api/auth/logout",
      expect.objectContaining({ method: "POST", credentials: "include" })
    );
  });

  it("fetchBoard returns board data", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => initialData,
    } as Response);
    await expect(fetchBoard()).resolves.toEqual(initialData);
  });

  it("sendChat posts message and history", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => ({ message: "OK", board: null }),
    } as Response);
    await expect(
      sendChat("Hello", [{ role: "user", content: "Hi" }])
    ).resolves.toEqual({ message: "OK", board: null });
    expect(fetch).toHaveBeenCalledWith(
      "/api/ai/chat",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          message: "Hello",
          history: [{ role: "user", content: "Hi" }],
        }),
      })
    );
  });

  it("sendChat surfaces API error detail", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 400,
      ok: false,
      json: async () => ({ detail: "Model returned invalid JSON" }),
    } as Response);
    await expect(sendChat("x", [])).rejects.toThrow(
      "Model returned invalid JSON"
    );
  });

  it("saveBoard sends PUT with board json", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => initialData,
    } as Response);
    await saveBoard(initialData);
    expect(fetch).toHaveBeenCalledWith(
      "/api/board",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify(initialData),
      })
    );
  });
});
