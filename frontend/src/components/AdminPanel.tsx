"use client";

import { useEffect, useState } from "react";
import {
  deleteAdminUser,
  fetchAdminUsers,
  patchAdminUser,
  type AdminUser,
} from "@/lib/api";

type AdminPanelProps = {
  currentUsername: string;
  onClose: () => void;
};

export const AdminPanel = ({ currentUsername, onClose }: AdminPanelProps) => {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  useEffect(() => {
    void fetchAdminUsers()
      .then(setUsers)
      .catch((err: Error) => setError(err.message));
  }, []);

  const handleToggleAdmin = async (username: string, newValue: boolean) => {
    setError(null);
    try {
      const updated = await patchAdminUser(username, newValue);
      setUsers((prev) =>
        prev.map((u) => (u.username === updated.username ? updated : u))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update user");
    }
  };

  const handleDelete = async (username: string) => {
    setError(null);
    try {
      await deleteAdminUser(username);
      setUsers((prev) => prev.filter((u) => u.username !== username));
      setDeleteConfirm(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete user");
    }
  };

  const formatDate = (dateStr: string): string => {
    try {
      return new Date(dateStr).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Admin panel"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--stroke)] bg-white shadow-xl">
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--stroke)] px-6 py-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[var(--navy-dark)]">
              Admin Panel
            </h2>
            <p className="text-xs text-[var(--gray-text)]">User management</p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="rounded-full p-1.5 text-[var(--gray-text)] hover:bg-[var(--surface)] hover:text-[var(--navy-dark)]"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <p className="mb-4 text-xs text-red-600" role="alert">
              {error}
            </p>
          )}

          <p className="mb-4 text-xs text-[var(--gray-text)]">
            {users.length} registered user{users.length !== 1 ? "s" : ""}
          </p>

          <ul aria-label="Users" className="space-y-2">
            {users.map((u) => (
              <li
                key={u.username}
                data-testid={`admin-user-${u.username}`}
                className="flex items-center gap-3 rounded-xl border border-[var(--stroke)] bg-[var(--surface)] px-4 py-3"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--navy-dark)]">
                      {u.username}
                    </span>
                    {u.is_admin && (
                      <span className="rounded-full bg-[var(--primary-blue)]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--primary-blue)]">
                        Admin
                      </span>
                    )}
                    {u.username === currentUsername && (
                      <span className="text-[10px] text-[var(--gray-text)]">(you)</span>
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--gray-text)]">
                    Joined {formatDate(u.created_at)}
                  </p>
                </div>

                {u.username !== currentUsername && (
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      aria-label={
                        u.is_admin
                          ? `Remove admin from ${u.username}`
                          : `Make ${u.username} admin`
                      }
                      onClick={() => void handleToggleAdmin(u.username, !u.is_admin)}
                      className="rounded-full border border-[var(--stroke)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--gray-text)] transition hover:border-[var(--primary-blue)] hover:text-[var(--primary-blue)]"
                    >
                      {u.is_admin ? "Revoke admin" : "Make admin"}
                    </button>

                    {deleteConfirm === u.username ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Confirm delete ${u.username}`}
                          onClick={() => void handleDelete(u.username)}
                          className="rounded-full bg-red-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-red-700"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirm(null)}
                          className="rounded-full px-2 py-1 text-[10px] text-[var(--gray-text)] hover:text-[var(--navy-dark)]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Delete ${u.username}`}
                        onClick={() => setDeleteConfirm(u.username)}
                        className="rounded-full p-1.5 text-[var(--gray-text)] transition hover:bg-red-50 hover:text-red-600"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
                          <path d="M10 11v6M14 11v6" />
                        </svg>
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
