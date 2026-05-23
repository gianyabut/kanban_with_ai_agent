import { initialData } from "@/lib/kanban";
import {
  addColumn,
  addComment,
  addMember,
  changePassword,
  createBoard,
  deleteAdminUser,
  deleteBoard,
  deleteColumn,
  deleteComment,
  fetchActivity,
  fetchAdminUsers,
  fetchBoard,
  fetchBoards,
  fetchComments,
  fetchMe,
  fetchMembers,
  fetchProfile,
  login,
  logout,
  patchAdminUser,
  register,
  removeMember,
  renameBoard,
  renameColumn,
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

  it("addColumn posts title and returns board", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 201,
      ok: true,
      json: async () => initialData,
    } as Response);
    await expect(addColumn(1, "New Column")).resolves.toEqual(initialData);
    expect(fetch).toHaveBeenCalledWith(
      "/api/boards/1/columns",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("addColumn throws on 401", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 401, ok: false } as Response);
    await expect(addColumn(1, "New")).rejects.toThrow("Not authenticated");
  });

  it("deleteColumn sends DELETE and returns board", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => initialData,
    } as Response);
    await expect(deleteColumn(1, "col-done")).resolves.toEqual(initialData);
    expect(fetch).toHaveBeenCalledWith(
      "/api/boards/1/columns/col-done",
      expect.objectContaining({ method: "DELETE" })
    );
  });

  it("deleteColumn throws on 401", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 401, ok: false } as Response);
    await expect(deleteColumn(1, "col-done")).rejects.toThrow("Not authenticated");
  });

  it("renameColumn sends PATCH and returns board", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => initialData,
    } as Response);
    await expect(renameColumn(1, "col-backlog", "To Do")).resolves.toEqual(initialData);
    expect(fetch).toHaveBeenCalledWith(
      "/api/boards/1/columns/col-backlog",
      expect.objectContaining({ method: "PATCH" })
    );
  });

  it("renameColumn throws on 401", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 401, ok: false } as Response);
    await expect(renameColumn(1, "col-backlog", "To Do")).rejects.toThrow("Not authenticated");
  });

  it("renameColumn throws on other error", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 500, ok: false } as Response);
    await expect(renameColumn(1, "col-backlog", "To Do")).rejects.toThrow("Failed to rename column");
  });

  it("fetchProfile returns profile", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => ({ username: "user", is_admin: false }),
    } as Response);
    await expect(fetchProfile()).resolves.toEqual({ username: "user", is_admin: false });
  });

  it("fetchProfile throws on error", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 500, ok: false } as Response);
    await expect(fetchProfile()).rejects.toThrow("Failed to load profile");
  });

  it("changePassword sends POST", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 204, ok: true } as Response);
    await expect(changePassword("old", "newpass1")).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledWith(
      "/api/users/me/password",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("changePassword throws on 401", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 401, ok: false } as Response);
    await expect(changePassword("wrong", "newpass1")).rejects.toThrow("Current password is incorrect");
  });

  it("changePassword throws on other error", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 500, ok: false } as Response);
    await expect(changePassword("old", "newpass1")).rejects.toThrow("Failed to change password");
  });

  it("fetchMembers returns member list", async () => {
    const members = [{ username: "alice", role: "owner" }];
    vi.mocked(fetch).mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => members,
    } as Response);
    await expect(fetchMembers(1)).resolves.toEqual(members);
    expect(fetch).toHaveBeenCalledWith("/api/boards/1/members", expect.anything());
  });

  it("fetchMembers throws on 401", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 401, ok: false } as Response);
    await expect(fetchMembers(1)).rejects.toThrow("Not authenticated");
  });

  it("addMember posts username and returns member", async () => {
    const member = { username: "bob", role: "editor" };
    vi.mocked(fetch).mockResolvedValue({
      status: 201,
      ok: true,
      json: async () => member,
    } as Response);
    await expect(addMember(1, "bob")).resolves.toEqual(member);
    expect(fetch).toHaveBeenCalledWith(
      "/api/boards/1/members",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("addMember throws on 404 (user not found)", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 404, ok: false } as Response);
    await expect(addMember(1, "ghost")).rejects.toThrow("User not found");
  });

  it("addMember throws with server detail on other error", async () => {
    vi.mocked(fetch).mockResolvedValue({
      status: 400,
      ok: false,
      json: async () => ({ detail: "Cannot add the board owner as a member" }),
    } as Response);
    await expect(addMember(1, "alice")).rejects.toThrow("Cannot add the board owner as a member");
  });

  it("removeMember sends DELETE request", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 204, ok: true } as Response);
    await expect(removeMember(1, "bob")).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledWith(
      "/api/boards/1/members/bob",
      expect.objectContaining({ method: "DELETE" })
    );
  });

  it("removeMember throws on 401", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 401, ok: false } as Response);
    await expect(removeMember(1, "bob")).rejects.toThrow("Not authenticated");
  });

  it("fetchComments returns comment list", async () => {
    const comments = [{ id: 1, card_id: "c1", board_id: 1, username: "user", content: "hi", created_at: "2025-01-01" }];
    vi.mocked(fetch).mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => comments,
    } as Response);
    await expect(fetchComments(1, "c1")).resolves.toEqual(comments);
    expect(fetch).toHaveBeenCalledWith("/api/boards/1/cards/c1/comments", expect.anything());
  });

  it("fetchComments throws on 401", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 401, ok: false } as Response);
    await expect(fetchComments(1, "c1")).rejects.toThrow("Not authenticated");
  });

  it("fetchComments throws on other error", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 500, ok: false } as Response);
    await expect(fetchComments(1, "c1")).rejects.toThrow("Failed to load comments");
  });

  it("addComment posts content and returns comment", async () => {
    const comment = { id: 2, card_id: "c1", board_id: 1, username: "user", content: "hello", created_at: "2025-01-01" };
    vi.mocked(fetch).mockResolvedValue({
      status: 201,
      ok: true,
      json: async () => comment,
    } as Response);
    await expect(addComment(1, "c1", "hello")).resolves.toEqual(comment);
    expect(fetch).toHaveBeenCalledWith(
      "/api/boards/1/cards/c1/comments",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("addComment throws on 401", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 401, ok: false } as Response);
    await expect(addComment(1, "c1", "x")).rejects.toThrow("Not authenticated");
  });

  it("addComment throws on other error", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 500, ok: false } as Response);
    await expect(addComment(1, "c1", "x")).rejects.toThrow("Failed to add comment");
  });

  it("deleteComment sends DELETE request", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 204, ok: true } as Response);
    await expect(deleteComment(1, "c1", 5)).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledWith(
      "/api/boards/1/cards/c1/comments/5",
      expect.objectContaining({ method: "DELETE" })
    );
  });

  it("deleteComment throws on 401", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 401, ok: false } as Response);
    await expect(deleteComment(1, "c1", 5)).rejects.toThrow("Not authenticated");
  });

  it("deleteComment throws on other error", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 500, ok: false } as Response);
    await expect(deleteComment(1, "c1", 5)).rejects.toThrow("Failed to delete comment");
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

  it("fetchAdminUsers returns user list", async () => {
    const users = [{ username: "admin", is_admin: true, created_at: "2025-01-01" }];
    vi.mocked(fetch).mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => users,
    } as Response);
    await expect(fetchAdminUsers()).resolves.toEqual(users);
    expect(fetch).toHaveBeenCalledWith("/api/admin/users", expect.anything());
  });

  it("fetchAdminUsers throws on 401", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 401, ok: false } as Response);
    await expect(fetchAdminUsers()).rejects.toThrow("Not authenticated");
  });

  it("fetchAdminUsers throws on 403", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 403, ok: false } as Response);
    await expect(fetchAdminUsers()).rejects.toThrow("Admin access required");
  });

  it("patchAdminUser sends PATCH and returns updated user", async () => {
    const updated = { username: "bob", is_admin: true, created_at: "2025-01-01" };
    vi.mocked(fetch).mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => updated,
    } as Response);
    await expect(patchAdminUser("bob", true)).resolves.toEqual(updated);
    expect(fetch).toHaveBeenCalledWith(
      "/api/admin/users/bob",
      expect.objectContaining({ method: "PATCH" })
    );
  });

  it("patchAdminUser throws on 403", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 403, ok: false } as Response);
    await expect(patchAdminUser("bob", false)).rejects.toThrow("Admin access required");
  });

  it("deleteAdminUser sends DELETE", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 204, ok: true } as Response);
    await expect(deleteAdminUser("bob")).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledWith(
      "/api/admin/users/bob",
      expect.objectContaining({ method: "DELETE" })
    );
  });

  it("deleteAdminUser throws on 403", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 403, ok: false } as Response);
    await expect(deleteAdminUser("bob")).rejects.toThrow("Admin access required");
  });

  it("fetchActivity returns entries", async () => {
    const entries = [{ id: 1, board_id: 1, username: "user", action: "column_added", target_type: "column", target_id: "col-1", target_name: "Sprint", extra: null, created_at: "2026-01-01" }];
    vi.mocked(fetch).mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => entries,
    } as Response);
    await expect(fetchActivity(1)).resolves.toEqual(entries);
    expect(fetch).toHaveBeenCalledWith("/api/boards/1/activity", expect.anything());
  });

  it("fetchActivity throws on 401", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 401, ok: false } as Response);
    await expect(fetchActivity(1)).rejects.toThrow("Not authenticated");
  });

  it("fetchActivity throws on other error", async () => {
    vi.mocked(fetch).mockResolvedValue({ status: 500, ok: false } as Response);
    await expect(fetchActivity(1)).rejects.toThrow("Failed to load activity");
  });
});
