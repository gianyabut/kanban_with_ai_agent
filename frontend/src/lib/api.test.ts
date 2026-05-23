import { initialData } from "@/lib/kanban";
import {
  createBoard,
  deleteBoard,
  fetchBoard,
  fetchBoards,
  fetchMe,
  login,
  logout,
  register,
  renameBoard,
  saveBoard,
  sendChat,
} from "@/lib/api";

describe("api", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  it("fetchMe returns null on 401", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 401, ok: false } as Response);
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
    vi.mocked(fetch).mockResolvedValue({ status: 401, ok: false } as Response);
    await expect(login("user", "bad")).rejects.toThrow(/invalid credentials/i);
  });

  it("logout calls the logout endpoint", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 200, ok: true } as Response);
    await logout();
    expect(fetch).toHaveBeenCalledWith(
      "/api/auth/logout",
      expect.objectContaining({ method: "POST", credentials: "include" })
    );
  });

  it("register returns user on success", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 201,
      ok: true,
      json: async () => ({ username: "alice" }),
    } as Response);
    await expect(register("alice", "password1")).resolves.toEqual({ username: "alice" });
  });

  it("register throws on duplicate username", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 409, ok: false } as Response);
    await expect(register("user", "password1")).rejects.toThrow(/already taken/i);
  });

  it("register throws combined message on 422 with array detail", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 422,
      ok: false,
      json: async () => ({ detail: [{ msg: "string too short" }, { msg: "invalid format" }] }),
    } as Response);
    await expect(register("u", "pw")).rejects.toThrow("string too short, invalid format");
  });

  it("register throws default error on 422 without array detail", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 422,
      ok: false,
      json: async () => ({ detail: "some string error" }),
    } as Response);
    await expect(register("u", "pw")).rejects.toThrow(/invalid username or password/i);
  });

  it("register throws default error when 422 body is malformed JSON", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 422,
      ok: false,
      json: async () => { throw new Error("not json"); },
    } as Response);
    await expect(register("u", "pw")).rejects.toThrow(/invalid username or password/i);
  });

  it("register throws generic error on other failure", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 500, ok: false } as Response);
    await expect(register("u", "pw")).rejects.toThrow(/registration failed/i);
  });

  it("fetchBoards returns list", async () => {
    const boards = [{ id: 1, name: "My Board", created_at: "2026-01-01", card_count: 3 }];
    vi.mocked(fetch).mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => boards,
    } as Response);
    await expect(fetchBoards()).resolves.toEqual(boards);
  });

  it("createBoard posts name and returns meta", async () => {
    const meta = { id: 2, name: "Sprint 1", created_at: "2026-01-01", card_count: 0 };
    vi.mocked(fetch).mockResolvedValue({
      status: 201,
      ok: true,
      json: async () => meta,
    } as Response);
    await expect(createBoard("Sprint 1")).resolves.toEqual(meta);
    expect(fetch).toHaveBeenCalledWith(
      "/api/boards",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("deleteBoard sends DELETE", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 204, ok: true } as Response);
    await deleteBoard(1);
    expect(fetch).toHaveBeenCalledWith(
      "/api/boards/1",
      expect.objectContaining({ method: "DELETE" })
    );
  });

  it("renameBoard sends PATCH", async () => {
    const meta = { id: 1, name: "Renamed", created_at: "2026-01-01", card_count: 0 };
    vi.mocked(fetch).mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => meta,
    } as Response);
    await expect(renameBoard(1, "Renamed")).resolves.toEqual(meta);
    expect(fetch).toHaveBeenCalledWith(
      "/api/boards/1/name",
      expect.objectContaining({ method: "PATCH" })
    );
  });

  it("fetchBoard returns board data", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => initialData,
    } as Response);
    await expect(fetchBoard(42)).resolves.toEqual(initialData);
    expect(fetch).toHaveBeenCalledWith(
      "/api/boards/42",
      expect.anything()
    );
  });

  it("sendChat posts message, boardId and history", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => ({ message: "OK", board: null }),
    } as Response);
    await expect(
      sendChat(1, "Hello", [{ role: "user", content: "Hi" }])
    ).resolves.toEqual({ message: "OK", board: null });
    expect(fetch).toHaveBeenCalledWith(
      "/api/ai/chat",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          board_id: 1,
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
    await expect(sendChat(1, "x", [])).rejects.toThrow("Model returned invalid JSON");
  });

  it("sendChat falls back to default error when body has no detail", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 400,
      ok: false,
      json: async () => ({ other: "field" }),
    } as Response);
    await expect(sendChat(1, "x", [])).rejects.toThrow("Chat request failed");
  });

  it("sendChat falls back to default when error body JSON throws", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 500,
      ok: false,
      json: async () => { throw new Error("parse error"); },
    } as Response);
    await expect(sendChat(1, "x", [])).rejects.toThrow("Chat request failed");
  });

  it("sendChat falls back when detail is not a string", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 400,
      ok: false,
      json: async () => ({ detail: 42 }),
    } as Response);
    await expect(sendChat(1, "x", [])).rejects.toThrow("Chat request failed");
  });

  it("saveBoard sends PUT with board json", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => initialData,
    } as Response);
    await saveBoard(5, initialData);
    expect(fetch).toHaveBeenCalledWith(
      "/api/boards/5",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify(initialData),
      })
    );
  });
});
