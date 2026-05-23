"use client";

import { useEffect, useState, type FormEvent } from "react";
import { addMember, fetchMembers, removeMember, type BoardMember } from "@/lib/api";

type BoardMembersModalProps = {
  boardId: number;
  boardName: string;
  currentUsername: string;
  isOwner: boolean;
  onClose: () => void;
};

export const BoardMembersModal = ({
  boardId,
  boardName,
  currentUsername,
  isOwner,
  onClose,
}: BoardMembersModalProps) => {
  const [members, setMembers] = useState<BoardMember[]>([]);
  const [inviteUsername, setInviteUsername] = useState("");
  const [inviting, setInviting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  useEffect(() => {
    void fetchMembers(boardId)
      .then(setMembers)
      .catch(() => setError("Failed to load members"));
  }, [boardId]);

  const handleInvite = async (e: FormEvent) => {
    e.preventDefault();
    const name = inviteUsername.trim();
    if (!name || inviting) return;
    setInviting(true);
    setError(null);
    try {
      const member = await addMember(boardId, name);
      setMembers((prev) => [...prev, member]);
      setInviteUsername("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add member");
    } finally {
      setInviting(false);
    }
  };

  const handleRemove = async (username: string) => {
    setError(null);
    try {
      await removeMember(boardId, username);
      setMembers((prev) => prev.filter((m) => m.username !== username));
      if (username === currentUsername) onClose();
    } catch {
      setError("Failed to remove member");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Manage members"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--stroke)] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--stroke)] px-6 py-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[var(--navy-dark)]">
              Members
            </h2>
            <p className="text-xs text-[var(--gray-text)]">{boardName}</p>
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

        <div className="p-6 space-y-4">
          {error && (
            <p className="text-xs text-red-600" role="alert">
              {error}
            </p>
          )}

          <ul aria-label="Members list" className="space-y-2">
            {members.map((member) => (
              <li
                key={member.username}
                className="flex items-center justify-between rounded-xl border border-[var(--stroke)] bg-[var(--surface)] px-4 py-2.5"
                data-testid={`member-${member.username}`}
              >
                <div>
                  <span className="text-sm font-semibold text-[var(--navy-dark)]">
                    {member.username}
                  </span>
                  <span
                    className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                      member.role === "owner"
                        ? "bg-[var(--primary-blue)]/10 text-[var(--primary-blue)]"
                        : "bg-[var(--secondary-purple)]/10 text-[var(--secondary-purple)]"
                    }`}
                  >
                    {member.role}
                  </span>
                </div>
                {member.role !== "owner" && (isOwner || member.username === currentUsername) && (
                  <button
                    type="button"
                    aria-label={
                      member.username === currentUsername
                        ? "Leave board"
                        : `Remove ${member.username}`
                    }
                    onClick={() => void handleRemove(member.username)}
                    className="rounded-full p-1 text-[var(--gray-text)] hover:bg-red-50 hover:text-red-600"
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
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                )}
              </li>
            ))}
          </ul>

          {isOwner && (
            <form onSubmit={(e) => void handleInvite(e)} className="flex gap-2 pt-2">
              <input
                value={inviteUsername}
                onChange={(e) => setInviteUsername(e.target.value)}
                placeholder="Username to invite…"
                aria-label="Username to invite"
                className="flex-1 rounded-xl border border-[var(--stroke)] bg-white px-3 py-2 text-sm text-[var(--navy-dark)] outline-none focus:border-[var(--primary-blue)]"
              />
              <button
                type="submit"
                disabled={inviting || !inviteUsername.trim()}
                className="shrink-0 rounded-full bg-[var(--primary-blue)] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white transition hover:brightness-110 disabled:opacity-60"
              >
                {inviting ? "Inviting…" : "Invite"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
