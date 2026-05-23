"use client";

import { useState } from "react";
import type { BoardMeta } from "@/lib/api";
import { AdminPanel } from "@/components/AdminPanel";
import { BoardMembersModal } from "@/components/BoardMembersModal";

type BoardListProps = {
  username: string;
  isAdmin?: boolean;
  boards: BoardMeta[];
  onSelectBoard: (boardId: number) => void;
  onCreateBoard: (name: string) => Promise<void>;
  onDeleteBoard: (boardId: number) => Promise<void>;
  onRenameBoard: (boardId: number, name: string) => Promise<void>;
  onLogout: () => void | Promise<void>;
};

export const BoardList = ({
  username,
  isAdmin = false,
  boards,
  onSelectBoard,
  onCreateBoard,
  onDeleteBoard,
  onRenameBoard,
  onLogout,
}: BoardListProps) => {
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [membersModalBoard, setMembersModalBoard] = useState<BoardMeta | null>(null);
  const [adminPanelOpen, setAdminPanelOpen] = useState(false);

  const handleCreate = async () => {
    const name = newName.trim();
    if (!name) return;
    setCreating(true);
    setCreateError(null);
    try {
      await onCreateBoard(name);
      setNewName("");
    } catch {
      setCreateError("Failed to create board.");
    } finally {
      setCreating(false);
    }
  };

  const startRename = (board: BoardMeta) => {
    setRenamingId(board.id);
    setRenameValue(board.name);
    setDeleteConfirmId(null);
  };

  const commitRename = async (boardId: number) => {
    const name = renameValue.trim();
    if (!name) {
      setRenamingId(null);
      return;
    }
    try {
      await onRenameBoard(boardId, name);
    } catch {
      // ignore
    } finally {
      setRenamingId(null);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      <div className="pointer-events-none absolute left-0 top-0 h-[420px] w-[420px] -translate-x-1/3 -translate-y-1/3 rounded-full bg-[radial-gradient(circle,_rgba(32,157,215,0.25)_0%,_rgba(32,157,215,0.05)_55%,_transparent_70%)]" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-[520px] w-[520px] translate-x-1/4 translate-y-1/4 rounded-full bg-[radial-gradient(circle,_rgba(117,57,145,0.18)_0%,_rgba(117,57,145,0.05)_55%,_transparent_75%)]" />

      <main className="relative mx-auto w-full max-w-2xl flex-1 px-4 pb-10 pt-8">
        <header className="mb-8 flex items-center justify-between gap-4 rounded-2xl border border-[var(--stroke)] bg-white/80 px-6 py-4 shadow-[var(--shadow)] backdrop-blur">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.35em] text-[var(--gray-text)]">
              Project Management
            </p>
            <h1 className="mt-0.5 font-display text-xl font-semibold text-[var(--navy-dark)]">
              Your Boards
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-[var(--gray-text)] sm:inline">
              Signed in as{" "}
              <span className="font-semibold text-[var(--primary-blue)]">{username}</span>
            </span>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setAdminPanelOpen(true)}
                className="flex items-center gap-1.5 rounded-full border border-[var(--stroke)] px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--primary-blue)] transition hover:border-[var(--primary-blue)] hover:bg-[var(--primary-blue)]/5"
                data-testid="admin-panel-btn"
              >
                Admin
              </button>
            )}
            <button
              type="button"
              onClick={() => void onLogout()}
              className="flex items-center gap-1.5 rounded-full border border-[var(--stroke)] px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--gray-text)] transition hover:border-[var(--navy-dark)] hover:text-[var(--navy-dark)]"
            >
              Log out
            </button>
          </div>
        </header>

        <section className="space-y-3" data-testid="board-list">
          {boards.map((board) => (
            <div
              key={board.id}
              data-testid={`board-item-${board.id}`}
              className="flex items-center gap-3 rounded-2xl border border-[var(--stroke)] bg-white/80 px-5 py-4 shadow-[var(--shadow)] backdrop-blur"
            >
              {renamingId === board.id ? (
                <input
                  autoFocus
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onBlur={() => void commitRename(board.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void commitRename(board.id);
                    if (e.key === "Escape") setRenamingId(null);
                  }}
                  className="flex-1 rounded-lg border border-[var(--primary-blue)] px-2 py-1 text-sm text-[var(--navy-dark)] outline-none"
                  aria-label="Rename board"
                />
              ) : (
                <button
                  type="button"
                  className="flex-1 text-left"
                  onClick={() => onSelectBoard(board.id)}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--navy-dark)]">{board.name}</span>
                    {board.role === "editor" && (
                      <span className="rounded-full bg-[var(--secondary-purple)]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--secondary-purple)]">
                        Shared
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-[var(--gray-text)]">
                    {board.card_count} card{board.card_count !== 1 ? "s" : ""}
                  </span>
                </button>
              )}

              <div className="flex shrink-0 items-center gap-2">
                {board.role === "owner" && (
                  <>
                    <button
                      type="button"
                      aria-label={`Rename ${board.name}`}
                      onClick={() => startRename(board)}
                      className="rounded-full p-1.5 text-[var(--gray-text)] transition hover:bg-[var(--surface)] hover:text-[var(--navy-dark)]"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                    </button>

                    <button
                      type="button"
                      aria-label={`Share ${board.name}`}
                      onClick={() => setMembersModalBoard(board)}
                      className="rounded-full p-1.5 text-[var(--gray-text)] transition hover:bg-[var(--surface)] hover:text-[var(--navy-dark)]"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                      </svg>
                    </button>

                    {deleteConfirmId === board.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="Confirm delete"
                          onClick={() => {
                            void onDeleteBoard(board.id);
                            setDeleteConfirmId(null);
                          }}
                          className="rounded-full bg-red-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-red-700"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmId(null)}
                          className="rounded-full px-2 py-1 text-[10px] text-[var(--gray-text)] hover:text-[var(--navy-dark)]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Delete ${board.name}`}
                        onClick={() => setDeleteConfirmId(board.id)}
                        className="rounded-full p-1.5 text-[var(--gray-text)] transition hover:bg-red-50 hover:text-red-600"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6l-1 14H6L5 6" />
                          <path d="M10 11v6M14 11v6" />
                          <path d="M9 6V4h6v2" />
                        </svg>
                      </button>
                    )}
                  </>
                )}

                <button
                  type="button"
                  onClick={() => onSelectBoard(board.id)}
                  className="rounded-full bg-[var(--primary-blue)] px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-white transition hover:brightness-110"
                >
                  Open
                </button>
              </div>
            </div>
          ))}

          {boards.length === 0 && (
            <p className="text-center text-sm text-[var(--gray-text)]">
              No boards yet. Create one below.
            </p>
          )}
        </section>

        <div className="mt-6 rounded-2xl border border-[var(--stroke)] bg-white/80 p-5 shadow-[var(--shadow)] backdrop-blur">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]">
            New Board
          </h2>
          <div className="flex gap-2">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void handleCreate();
              }}
              placeholder="Board name"
              className="flex-1 rounded-xl border border-[var(--stroke)] bg-white px-3 py-2 text-sm text-[var(--navy-dark)] outline-none focus:border-[var(--primary-blue)]"
              data-testid="new-board-name"
            />
            <button
              type="button"
              onClick={() => void handleCreate()}
              disabled={creating || !newName.trim()}
              className="rounded-full bg-[var(--secondary-purple)] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white transition hover:brightness-110 disabled:opacity-60"
              data-testid="create-board-btn"
            >
              {creating ? "Creating..." : "Create"}
            </button>
          </div>
          {createError && (
            <p className="mt-2 text-sm text-red-600" role="alert">
              {createError}
            </p>
          )}
        </div>
      </main>

      {membersModalBoard && (
        <BoardMembersModal
          boardId={membersModalBoard.id}
          boardName={membersModalBoard.name}
          currentUsername={username}
          isOwner={membersModalBoard.role === "owner"}
          onClose={() => setMembersModalBoard(null)}
        />
      )}

      {adminPanelOpen && (
        <AdminPanel
          currentUsername={username}
          onClose={() => setAdminPanelOpen(false)}
        />
      )}
    </div>
  );
};
