"use client";

import { useCallback, useEffect, useState } from "react";
import { KanbanBoard } from "@/components/KanbanBoard";
import { LoginForm } from "@/components/LoginForm";
import { fetchMe, login, logout, type User } from "@/lib/api";

type AuthState =
  | { status: "loading" }
  | { status: "login" }
  | { status: "authed"; user: User };

export const AuthGate = () => {
  const [auth, setAuth] = useState<AuthState>({ status: "loading" });

  const refreshSession = useCallback(async () => {
    try {
      const user = await fetchMe();
      setAuth(user ? { status: "authed", user } : { status: "login" });
    } catch {
      setAuth({ status: "login" });
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const handleLogin = async (username: string, password: string) => {
    const user = await login(username, password);
    setAuth({ status: "authed", user });
  };

  const handleLogout = async () => {
    await logout();
    setAuth({ status: "login" });
  };

  if (auth.status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-[var(--gray-text)]">
        Loading...
      </div>
    );
  }

  if (auth.status === "login") {
    return <LoginForm onLogin={handleLogin} />;
  }

  return (
    <KanbanBoard username={auth.user.username} onLogout={handleLogout} />
  );
};
