import type { BoardData } from "@/lib/kanban";

export type User = {
  username: string;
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
  if (response.status === 401) {
    return null;
  }
  if (!response.ok) {
    throw new Error("Failed to check session");
  }
  return response.json() as Promise<User>;
};

export const login = async (
  username: string,
  password: string
): Promise<User> => {
  const response = await apiFetch("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
  if (response.status === 401) {
    throw new Error("Invalid credentials");
  }
  if (!response.ok) {
    throw new Error("Login failed");
  }
  return response.json() as Promise<User>;
};

export const logout = async (): Promise<void> => {
  const response = await apiFetch("/api/auth/logout", { method: "POST" });
  if (!response.ok) {
    throw new Error("Logout failed");
  }
};

export const fetchBoard = async (): Promise<BoardData> => {
  const response = await apiFetch("/api/board");
  if (response.status === 401) {
    throw new Error("Not authenticated");
  }
  if (!response.ok) {
    throw new Error("Failed to load board");
  }
  return response.json() as Promise<BoardData>;
};

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type ChatResponse = {
  message: string;
  board: BoardData | null;
};

export const sendChat = async (
  message: string,
  history: ChatMessage[]
): Promise<ChatResponse> => {
  const response = await apiFetch("/api/ai/chat", {
    method: "POST",
    body: JSON.stringify({ message, history }),
  });
  if (response.status === 401) {
    throw new Error("Not authenticated");
  }
  if (!response.ok) {
    let detail = "Chat request failed";
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) {
        detail = body.detail;
      }
    } catch {
      // ignore parse errors
    }
    throw new Error(detail);
  }
  return response.json() as Promise<ChatResponse>;
};

export const saveBoard = async (board: BoardData): Promise<BoardData> => {
  const response = await apiFetch("/api/board", {
    method: "PUT",
    body: JSON.stringify(board),
  });
  if (response.status === 401) {
    throw new Error("Not authenticated");
  }
  if (!response.ok) {
    throw new Error("Failed to save board");
  }
  return response.json() as Promise<BoardData>;
};
