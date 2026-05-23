"use client";

import { useCallback, useEffect, useState } from "react";
import { BoardList } from "@/components/BoardList";
import { KanbanBoard } from "@/components/KanbanBoard";
import { LoginForm } from "@/components/LoginForm";
import { RegisterForm } from "@/components/RegisterForm";
import {
  createBoard,
  deleteBoard,
  fetchBoards,
  fetchMe,
  fetchProfile,
  login,
  logout,
  register,
  renameBoard,
  type BoardMeta,
  type User,
} from "@/lib/api";

type AuthState =
  | { status: "loading" }
  | { status: "login" }
  | { status: "register" }
  | { status: "boards"; user: User; boards: BoardMeta[] }
  | { status: "board"; user: User; boards: BoardMeta[]; boardId: number };

export const AuthGate = () => {
  const [auth, setAuth] = useState<AuthState>({ status: "loading" });

  const loadBoards = useCallback(async (user: User) => {
    try {
      const [boards, profile] = await Promise.all([fetchBoards(), fetchProfile()]);
      setAuth({ status: "boards", user: { ...user, is_admin: profile.is_admin }, boards });
    } catch {
      setAuth({ status: "login" });
    }
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const user = await fetchMe();
      if (user) {
        await loadBoards(user);
      } else {
        setAuth({ status: "login" });
      }
    } catch {
      setAuth({ status: "login" });
    }
  }, [loadBoards]);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const handleLogin = async (username: string, password: string) => {
    const user = await login(username, password);
    await loadBoards(user);
  };

  const handleRegister = async (username: string, password: string) => {
    const user = await register(username, password);
    await loadBoards(user);
  };

  const handleLogout = async () => {
    await logout();
    setAuth({ status: "login" });
  };

  const handleSelectBoard = (boardId: number) => {
    if (auth.status !== "boards" && auth.status !== "board") return;
    setAuth({ ...auth, status: "board", boardId });
  };

  const handleBackToBoards = useCallback(async () => {
    if (auth.status !== "board") return;
    await loadBoards(auth.user);
  }, [auth, loadBoards]);

  const handleCreateBoard = async (name: string) => {
    const meta = await createBoard(name);
    if (auth.status !== "boards" && auth.status !== "board") return;
    const boards = [...(auth.status === "boards" ? auth.boards : auth.boards), meta];
    setAuth({ ...auth, status: "boards", boards });
  };

  const handleDeleteBoard = async (boardId: number) => {
    await deleteBoard(boardId);
    if (auth.status !== "boards" && auth.status !== "board") return;
    const boards = auth.boards.filter((b) => b.id !== boardId);
    setAuth({ ...auth, status: "boards", boards });
  };

  const handleRenameBoard = async (boardId: number, name: string) => {
    const updated = await renameBoard(boardId, name);
    if (auth.status !== "boards" && auth.status !== "board") return;
    const boards = auth.boards.map((b) => (b.id === boardId ? updated : b));
    setAuth({ ...auth, boards });
  };

  if (auth.status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-[var(--gray-text)]">
        Loading...
      </div>
    );
  }

  if (auth.status === "login") {
    return (
      <LoginForm
        onLogin={handleLogin}
        onShowRegister={() => setAuth({ status: "register" })}
      />
    );
  }

  if (auth.status === "register") {
    return (
      <RegisterForm
        onRegister={handleRegister}
        onShowLogin={() => setAuth({ status: "login" })}
      />
    );
  }

  if (auth.status === "boards") {
    return (
      <BoardList
        username={auth.user.username}
        isAdmin={auth.user.is_admin ?? false}
        boards={auth.boards}
        onSelectBoard={handleSelectBoard}
        onCreateBoard={handleCreateBoard}
        onDeleteBoard={handleDeleteBoard}
        onRenameBoard={handleRenameBoard}
        onLogout={handleLogout}
      />
    );
  }

  const currentBoard = auth.boards.find((b) => b.id === auth.boardId);

  return (
    <KanbanBoard
      username={auth.user.username}
      boardId={auth.boardId}
      boardName={currentBoard?.name ?? "Board"}
      onLogout={handleLogout}
      onBackToBoards={() => void handleBackToBoards()}
    />
  );
};
