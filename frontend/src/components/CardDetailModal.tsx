"use client";

import { useEffect, useState, type FormEvent } from "react";
import clsx from "clsx";
import { LABEL_OPTIONS, type Card, type Priority } from "@/lib/kanban";
import {
  addComment as apiAddComment,
  deleteComment as apiDeleteComment,
  fetchComments,
  fetchMembers,
  type BoardMember,
  type Comment,
} from "@/lib/api";

type CardDetailModalProps = {
  card: Card;
  boardId?: number;
  username?: string;
  onSave: (updated: Card) => void;
  onClose: () => void;
};

const PRIORITY_OPTIONS: { value: Priority; label: string; color: string }[] = [
  { value: "none", label: "None", color: "text-[var(--gray-text)]" },
  { value: "low", label: "Low", color: "text-green-600" },
  { value: "medium", label: "Medium", color: "text-yellow-600" },
  { value: "high", label: "High", color: "text-red-600" },
];

const formatCommentDate = (dateStr: string): string => {
  try {
    return new Date(dateStr).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateStr;
  }
};

export const CardDetailModal = ({
  card,
  boardId,
  username,
  onSave,
  onClose,
}: CardDetailModalProps) => {
  const [title, setTitle] = useState(card.title);
  const [details, setDetails] = useState(card.details);
  const [priority, setPriority] = useState<Priority>(card.priority);
  const [dueDate, setDueDate] = useState(card.due_date ?? "");
  const [assignee, setAssignee] = useState(card.assignee ?? "");
  const [labels, setLabels] = useState<string[]>(card.labels ?? []);
  const [members, setMembers] = useState<BoardMember[]>([]);

  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [commentError, setCommentError] = useState<string | null>(null);
  const [addingComment, setAddingComment] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  useEffect(() => {
    if (!boardId) return;
    void fetchMembers(boardId)
      .then(setMembers)
      .catch(() => {/* best-effort */});
  }, [boardId]);

  useEffect(() => {
    if (!boardId) return;
    let cancelled = false;
    void fetchComments(boardId, card.id)
      .then((data) => {
        if (!cancelled) setComments(data);
      })
      .catch(() => {
        // silently fail — comments are best-effort
      });
    return () => {
      cancelled = true;
    };
  }, [boardId, card.id]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave({
      ...card,
      title: title.trim(),
      details,
      priority,
      due_date: dueDate || null,
      assignee: assignee || null,
      labels,
    });
    onClose();
  };

  const handleAddComment = async (e: FormEvent) => {
    e.preventDefault();
    const text = newComment.trim();
    if (!text || !boardId || addingComment) return;
    setAddingComment(true);
    setCommentError(null);
    try {
      const comment = await apiAddComment(boardId, card.id, text);
      setComments((prev) => [...prev, comment]);
      setNewComment("");
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : "Failed to add comment");
    } finally {
      setAddingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    if (!boardId) return;
    setCommentError(null);
    try {
      await apiDeleteComment(boardId, card.id, commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch {
      setCommentError("Failed to delete comment");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Edit card"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--stroke)] bg-white shadow-xl">
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--stroke)] px-6 py-4">
          <h2 className="font-display text-base font-semibold text-[var(--navy-dark)]">
            Edit Card
          </h2>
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

        <div className="flex-1 overflow-y-auto">
          <form onSubmit={handleSubmit} className="space-y-4 p-6">
            <div>
              <label
                htmlFor="card-title"
                className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]"
              >
                Title
              </label>
              <input
                id="card-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-2 w-full rounded-xl border border-[var(--stroke)] bg-white px-3 py-2 text-sm text-[var(--navy-dark)] outline-none focus:border-[var(--primary-blue)]"
                required
                autoFocus
              />
            </div>

            <div>
              <label
                htmlFor="card-details"
                className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]"
              >
                Details
              </label>
              <textarea
                id="card-details"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                rows={4}
                className="mt-2 w-full resize-none rounded-xl border border-[var(--stroke)] bg-white px-3 py-2 text-sm text-[var(--navy-dark)] outline-none focus:border-[var(--primary-blue)]"
              />
            </div>

            <div className="flex gap-4">
              <div className="flex-1">
                <label
                  htmlFor="card-priority"
                  className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]"
                >
                  Priority
                </label>
                <select
                  id="card-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as Priority)}
                  className="mt-2 w-full rounded-xl border border-[var(--stroke)] bg-white px-3 py-2 text-sm text-[var(--navy-dark)] outline-none focus:border-[var(--primary-blue)]"
                >
                  {PRIORITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex-1">
                <label
                  htmlFor="card-due-date"
                  className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]"
                >
                  Due Date
                </label>
                <input
                  id="card-due-date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-[var(--stroke)] bg-white px-3 py-2 text-sm text-[var(--navy-dark)] outline-none focus:border-[var(--primary-blue)]"
                />
              </div>
            </div>

            {members.length > 0 && (
              <div>
                <label
                  htmlFor="card-assignee"
                  className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]"
                >
                  Assignee
                </label>
                <select
                  id="card-assignee"
                  value={assignee}
                  onChange={(e) => setAssignee(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-[var(--stroke)] bg-white px-3 py-2 text-sm text-[var(--navy-dark)] outline-none focus:border-[var(--primary-blue)]"
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.username} value={m.username}>
                      {m.username}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]">
                Labels
              </p>
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Card labels">
                {LABEL_OPTIONS.map((opt) => {
                  const checked = labels.includes(opt.id);
                  return (
                    <label
                      key={opt.id}
                      className={clsx(
                        "flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition",
                        checked
                          ? `${opt.color} border-current`
                          : "border-[var(--stroke)] text-[var(--gray-text)] hover:border-current"
                      )}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={checked}
                        onChange={() =>
                          setLabels((prev) =>
                            checked ? prev.filter((l) => l !== opt.id) : [...prev, opt.id]
                          )
                        }
                        aria-label={`Label: ${opt.label}`}
                      />
                      {opt.label}
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-[var(--stroke)] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--gray-text)] hover:border-[var(--navy-dark)] hover:text-[var(--navy-dark)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-full bg-[var(--secondary-purple)] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white hover:brightness-110"
              >
                Save
              </button>
            </div>
          </form>

          {boardId && (
            <div className="border-t border-[var(--stroke)] px-6 pb-6 pt-4">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]">
                Comments ({comments.length})
              </h3>

              {comments.length > 0 && (
                <ul
                  aria-label="Comments list"
                  className="mb-4 max-h-48 space-y-3 overflow-y-auto"
                >
                  {comments.map((comment) => (
                    <li
                      key={comment.id}
                      className="group flex items-start gap-2 rounded-xl border border-[var(--stroke)] bg-[var(--surface)] p-3"
                      data-testid={`comment-${comment.id}`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[var(--navy-dark)]">
                            {comment.username}
                          </span>
                          <span className="text-[10px] text-[var(--gray-text)]">
                            {formatCommentDate(comment.created_at)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-5 text-[var(--navy-dark)]">
                          {comment.content}
                        </p>
                      </div>
                      {comment.username === username && (
                        <button
                          type="button"
                          aria-label={`Delete comment by ${comment.username}`}
                          onClick={() => void handleDeleteComment(comment.id)}
                          className="mt-0.5 shrink-0 rounded-full p-1 text-[var(--gray-text)] opacity-0 transition-all hover:bg-red-50 hover:text-red-500 group-hover:opacity-100 focus-visible:opacity-100"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="12"
                            height="12"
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
                    </li>
                  ))}
                </ul>
              )}

              {commentError && (
                <p className="mb-3 text-xs text-red-600" role="alert">
                  {commentError}
                </p>
              )}

              <form onSubmit={(e) => void handleAddComment(e)} className="flex gap-2">
                <input
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Add a comment…"
                  aria-label="New comment"
                  maxLength={2000}
                  className="flex-1 rounded-xl border border-[var(--stroke)] bg-white px-3 py-2 text-sm text-[var(--navy-dark)] outline-none focus:border-[var(--primary-blue)]"
                />
                <button
                  type="submit"
                  disabled={addingComment || !newComment.trim()}
                  className="shrink-0 rounded-full bg-[var(--primary-blue)] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white transition hover:brightness-110 disabled:opacity-60"
                >
                  {addingComment ? "Posting…" : "Post"}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
