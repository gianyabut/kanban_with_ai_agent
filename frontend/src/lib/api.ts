import type { BoardData } from "@/lib/kanban";

export type User = {
  username: string;
  is_admin?: boolean;
};

export type BoardMeta = {
  id: number;
  name: string;
  created_at: string;
  card_count: number;
  role: "owner" | "editor";
};

export type BoardMember = {
  username: string;
  role: "owner" | "editor";
};

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type ChatResponse = {
  message: string;
  board: BoardData | null;
};

const apiFetch = (path: string, init?: RequestInit) =>
  fetch(path, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

export const fetchMe = async (): Promise<User | null> => {
  const response = await apiFetch("/api/auth/me");
  if (response.status === 401) return null;
  if (!response.ok) throw new Error("Failed to check session");
  return (await response.json()) as User;
};

export const login = async (username: string, password: string): Promise<User> => {
  const response = await apiFetch("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
  if (response.status === 401) throw new Error("Invalid credentials");
  if (!response.ok) throw new Error("Login failed");
  return (await response.json()) as User;
};

export const register = async (username: string, password: string): Promise<User> => {
  const response = await apiFetch("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
  if (response.status === 409) throw new Error("Username already taken");
  if (response.status === 422) {
    let detail = "Invalid username or password";
    try {
      const body = (await response.json()) as { detail?: unknown };
      if (Array.isArray(body.detail)) {
        detail = (body.detail as Array<{ msg: string }>)
          .map((e) => e.msg)
          .join(", ");
      }
    } catch {
      // keep default
    }
    throw new Error(detail);
  }
  if (!response.ok) throw new Error("Registration failed");
  return (await response.json()) as User;
};

export const logout = async (): Promise<void> => {
  const response = await apiFetch("/api/auth/logout", { method: "POST" });
  if (!response.ok) throw new Error("Logout failed");
};

export const fetchBoards = async (): Promise<BoardMeta[]> => {
  const response = await apiFetch("/api/boards");
  if (response.status === 401) throw new Error("Not authenticated");
  if (!response.ok) throw new Error("Failed to load boards");
  return (await response.json()) as BoardMeta[];
};

export const createBoard = async (name: string): Promise<BoardMeta> => {
  const response = await apiFetch("/api/boards", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
  if (response.status === 401) throw new Error("Not authenticated");
  if (!response.ok) throw new Error("Failed to create board");
  return (await response.json()) as BoardMeta;
};

export const deleteBoard = async (boardId: number): Promise<void> => {
  const response = await apiFetch(`/api/boards/${boardId}`, { method: "DELETE" });
  if (response.status === 401) throw new Error("Not authenticated");
  if (!response.ok) throw new Error("Failed to delete board");
};

export const renameBoard = async (boardId: number, name: string): Promise<BoardMeta> => {
  const response = await apiFetch(`/api/boards/${boardId}/name`, {
    method: "PATCH",
    body: JSON.stringify({ name }),
  });
  if (response.status === 401) throw new Error("Not authenticated");
  if (!response.ok) throw new Error("Failed to rename board");
  return (await response.json()) as BoardMeta;
};

export const fetchBoard = async (boardId: number): Promise<BoardData> => {
  const response = await apiFetch(`/api/boards/${boardId}`);
  if (response.status === 401) throw new Error("Not authenticated");
  if (!response.ok) throw new Error("Failed to load board");
  return (await response.json()) as BoardData;
};

export const saveBoard = async (boardId: number, board: BoardData): Promise<BoardData> => {
  const response = await apiFetch(`/api/boards/${boardId}`, {
    method: "PUT",
    body: JSON.stringify(board),
  });
  if (response.status === 401) throw new Error("Not authenticated");
  if (!response.ok) throw new Error("Failed to save board");
  return (await response.json()) as BoardData;
};

export const addColumn = async (boardId: number, title: string): Promise<BoardData> => {
  const response = await apiFetch(`/api/boards/${boardId}/columns`, {
    method: "POST",
    body: JSON.stringify({ title }),
  });
  if (response.status === 401) throw new Error("Not authenticated");
  if (!response.ok) throw new Error("Failed to add column");
  return (await response.json()) as BoardData;
};

export const deleteColumn = async (boardId: number, columnId: string): Promise<BoardData> => {
  const response = await apiFetch(`/api/boards/${boardId}/columns/${columnId}`, {
    method: "DELETE",
  });
  if (response.status === 401) throw new Error("Not authenticated");
  if (!response.ok) throw new Error("Failed to delete column");
  return (await response.json()) as BoardData;
};

export const renameColumn = async (
  boardId: number,
  columnId: string,
  title: string
): Promise<BoardData> => {
  const response = await apiFetch(`/api/boards/${boardId}/columns/${columnId}`, {
    method: "PATCH",
    body: JSON.stringify({ title }),
  });
  if (response.status === 401) throw new Error("Not authenticated");
  if (!response.ok) throw new Error("Failed to rename column");
  return (await response.json()) as BoardData;
};

export type UserProfile = {
  username: string;
  is_admin: boolean;
};

export const fetchProfile = async (): Promise<UserProfile> => {
  const response = await apiFetch("/api/users/me");
  if (!response.ok) throw new Error("Failed to load profile");
  return (await response.json()) as UserProfile;
};

export const changePassword = async (
  currentPassword: string,
  newPassword: string
): Promise<void> => {
  const response = await apiFetch("/api/users/me/password", {
    method: "POST",
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
  });
  if (response.status === 401) throw new Error("Current password is incorrect");
  if (!response.ok) throw new Error("Failed to change password");
};

export type Comment = {
  id: number;
  card_id: string;
  board_id: number;
  username: string;
  content: string;
  created_at: string;
};

export type AdminUser = {
  username: string;
  is_admin: boolean;
  created_at: string;
};

export const fetchAdminUsers = async (): Promise<AdminUser[]> => {
  const response = await apiFetch("/api/admin/users");
  if (response.status === 401) throw new Error("Not authenticated");
  if (response.status === 403) throw new Error("Admin access required");
  if (!response.ok) throw new Error("Failed to load users");
  return (await response.json()) as AdminUser[];
};

export const patchAdminUser = async (username: string, is_admin: boolean): Promise<AdminUser> => {
  const response = await apiFetch(`/api/admin/users/${username}`, {
    method: "PATCH",
    body: JSON.stringify({ is_admin }),
  });
  if (response.status === 401) throw new Error("Not authenticated");
  if (response.status === 403) throw new Error("Admin access required");
  if (!response.ok) throw new Error("Failed to update user");
  return (await response.json()) as AdminUser;
};

export const deleteAdminUser = async (username: string): Promise<void> => {
  const response = await apiFetch(`/api/admin/users/${username}`, {
    method: "DELETE",
  });
  if (response.status === 401) throw new Error("Not authenticated");
  if (response.status === 403) throw new Error("Admin access required");
  if (!response.ok) throw new Error("Failed to delete user");
};

export const fetchMembers = async (boardId: number): Promise<BoardMember[]> => {
  const response = await apiFetch(`/api/boards/${boardId}/members`);
  if (response.status === 401) throw new Error("Not authenticated");
  if (!response.ok) throw new Error("Failed to load members");
  return (await response.json()) as BoardMember[];
};

export const addMember = async (boardId: number, username: string): Promise<BoardMember> => {
  const response = await apiFetch(`/api/boards/${boardId}/members`, {
    method: "POST",
    body: JSON.stringify({ username }),
  });
  if (response.status === 401) throw new Error("Not authenticated");
  if (response.status === 404) throw new Error("User not found");
  if (!response.ok) {
    let detail = "Failed to add member";
    try {
      const body = (await response.json()) as { detail?: string };
      if (typeof body.detail === "string") detail = body.detail;
    } catch { /* keep default */ }
    throw new Error(detail);
  }
  return (await response.json()) as BoardMember;
};

export const removeMember = async (boardId: number, memberUsername: string): Promise<void> => {
  const response = await apiFetch(`/api/boards/${boardId}/members/${memberUsername}`, {
    method: "DELETE",
  });
  if (response.status === 401) throw new Error("Not authenticated");
  if (!response.ok) throw new Error("Failed to remove member");
};

export const fetchComments = async (boardId: number, cardId: string): Promise<Comment[]> => {
  const response = await apiFetch(`/api/boards/${boardId}/cards/${cardId}/comments`);
  if (response.status === 401) throw new Error("Not authenticated");
  if (!response.ok) throw new Error("Failed to load comments");
  return (await response.json()) as Comment[];
};

export const addComment = async (boardId: number, cardId: string, content: string): Promise<Comment> => {
  const response = await apiFetch(`/api/boards/${boardId}/cards/${cardId}/comments`, {
    method: "POST",
    body: JSON.stringify({ content }),
  });
  if (response.status === 401) throw new Error("Not authenticated");
  if (!response.ok) throw new Error("Failed to add comment");
  return (await response.json()) as Comment;
};

export const deleteComment = async (boardId: number, cardId: string, commentId: number): Promise<void> => {
  const response = await apiFetch(`/api/boards/${boardId}/cards/${cardId}/comments/${commentId}`, {
    method: "DELETE",
  });
  if (response.status === 401) throw new Error("Not authenticated");
  if (!response.ok) throw new Error("Failed to delete comment");
};

export type ActivityEntry = {
  id: number;
  board_id: number;
  username: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  target_name: string | null;
  extra: Record<string, unknown> | null;
  created_at: string;
};

export const fetchActivity = async (boardId: number): Promise<ActivityEntry[]> => {
  const response = await apiFetch(`/api/boards/${boardId}/activity`);
  if (response.status === 401) throw new Error("Not authenticated");
  if (!response.ok) throw new Error("Failed to load activity");
  return (await response.json()) as ActivityEntry[];
};

export const sendChat = async (
  boardId: number,
  message: string,
  history: ChatMessage[]
): Promise<ChatResponse> => {
  const response = await apiFetch("/api/ai/chat", {
    method: "POST",
    body: JSON.stringify({ board_id: boardId, message, history }),
  });
  if (response.status === 401) throw new Error("Not authenticated");
  if (!response.ok) {
    let detail = "Chat request failed";
    try {
      const body: unknown = await response.json();
      if (
        typeof body === "object" &&
        body !== null &&
        "detail" in body &&
        typeof (body as Record<string, unknown>).detail === "string"
      ) {
        detail = (body as { detail: string }).detail;
      }
    } catch {
      // keep default
    }
    throw new Error(detail);
  }
  return (await response.json()) as ChatResponse;
};
