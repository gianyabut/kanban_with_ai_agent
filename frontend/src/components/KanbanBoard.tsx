"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { ActivityFeed } from "@/components/ActivityFeed";
import { AiChatSidebar } from "@/components/AiChatSidebar";
import { BoardFilterBar, DEFAULT_FILTER, isFilterActive, type BoardFilter } from "@/components/BoardFilterBar";
import { CardDetailModal } from "@/components/CardDetailModal";
import { KanbanColumn } from "@/components/KanbanColumn";
import { UserSettingsModal } from "@/components/UserSettingsModal";
import { KanbanCardPreview } from "@/components/KanbanCardPreview";
import { addColumn, deleteColumn, fetchBoard, saveBoard } from "@/lib/api";
import { kanbanCollisionDetection, resolveDropTargetId } from "@/lib/dnd";
import { createId, moveCard, type BoardData, type Card } from "@/lib/kanban";

const RENAME_SAVE_DELAY_MS = 400;

const cardMatchesFilter = (card: Card, filter: BoardFilter, username?: string): boolean => {
  if (filter.search.trim()) {
    const q = filter.search.toLowerCase();
    if (!card.title.toLowerCase().includes(q) && !card.details.toLowerCase().includes(q)) {
      return false;
    }
  }
  if (filter.priority !== "all" && card.priority !== filter.priority) {
    return false;
  }
  if (filter.overdue) {
    if (!card.due_date) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (new Date(card.due_date + "T00:00:00") > today) return false;
  }
  if (filter.assignee === "mine" && card.assignee !== (username ?? null)) {
    return false;
  }
  if (filter.assignee === "unassigned" && card.assignee !== null) {
    return false;
  }
  if (filter.label !== "all" && !(card.labels ?? []).includes(filter.label)) {
    return false;
  }
  return true;
};

type KanbanBoardProps = {
  username: string;
  boardId: number;
  boardName: string;
  onLogout: () => void | Promise<void>;
  onBackToBoards: () => void | Promise<void>;
};

export const KanbanBoard = ({ username, boardId, boardName, onLogout, onBackToBoards }: KanbanBoardProps) => {
  const [board, setBoard] = useState<BoardData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [editingCard, setEditingCard] = useState<Card | null>(null);
  const [newColumnName, setNewColumnName] = useState("");
  const [addingColumn, setAddingColumn] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showActivity, setShowActivity] = useState(false);
  const [filter, setFilter] = useState<BoardFilter>(DEFAULT_FILTER);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const renameTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveCounterRef = useRef(0);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    })
  );

  const persistBoard = useCallback(async (next: BoardData, previous?: BoardData) => {
    const id = ++saveCounterRef.current;
    setSaveError(null);
    try {
      const saved = await saveBoard(boardId, next);
      if (saveCounterRef.current === id) {
        setBoard(saved);
      }
    } catch {
      if (saveCounterRef.current === id) {
        setSaveError("Could not save changes. Try again.");
        if (previous) {
          setBoard(previous);
        }
      }
    }
  }, [boardId]);

  const scheduleRenameSave = useCallback(
    (next: BoardData) => {
      if (renameTimerRef.current) {
        clearTimeout(renameTimerRef.current);
      }
      renameTimerRef.current = setTimeout(() => {
        renameTimerRef.current = null;
        void persistBoard(next);
      }, RENAME_SAVE_DELAY_MS);
    },
    [persistBoard]
  );

  const applyBoardFromAi = useCallback((data: BoardData) => {
    setBoard(data);
    setSaveError(null);
  }, []);

  const retryLoad = useCallback(() => {
    setLoadError(null);
    setBoard(null);
    setLoadAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const data = await fetchBoard(boardId);
        if (!cancelled) {
          setBoard(data);
          setLoadError(null);
        }
      } catch {
        if (!cancelled) {
          setLoadError("Could not load your board.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [boardId, loadAttempt]);

  useEffect(() => {
    return () => {
      if (renameTimerRef.current) {
        clearTimeout(renameTimerRef.current);
      }
    };
  }, []);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveCardId(event.active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    if (!board) return;
    const { active, over, collisions } = event;
    setActiveCardId(null);

    const activeId = String(active.id);
    const overId = resolveDropTargetId(activeId, over, collisions);
    if (!overId) return;

    const next: BoardData = {
      ...board,
      columns: moveCard(board.columns, activeId, overId),
    };
    const previous = board;
    setBoard(next);
    void persistBoard(next, previous);
  };

  const handleRenameColumn = (columnId: string, title: string) => {
    if (!board) return;
    const next: BoardData = {
      ...board,
      columns: board.columns.map((column) =>
        column.id === columnId ? { ...column, title } : column
      ),
    };
    setBoard(next);
    scheduleRenameSave(next);
  };

  const handleAddCard = (columnId: string, title: string, details: string) => {
    if (!board) return;
    const previous = board;
    const id = createId("card");
    const next: BoardData = {
      ...board,
      cards: {
        ...board.cards,
        [id]: { id, title, details: details || "No details yet.", priority: "none", due_date: null, assignee: null, labels: [] },
      },
      columns: board.columns.map((column) =>
        column.id === columnId
          ? { ...column, cardIds: [...column.cardIds, id] }
          : column
      ),
    };
    setBoard(next);
    void persistBoard(next, previous);
  };

  const handleEditCard = (card: Card) => {
    setEditingCard(card);
  };

  const handleSaveCard = (updated: Card) => {
    if (!board) return;
    const previous = board;
    const next: BoardData = {
      ...board,
      cards: { ...board.cards, [updated.id]: updated },
    };
    setBoard(next);
    void persistBoard(next, previous);
  };

  const handleAddColumn = async () => {
    const name = newColumnName.trim();
    if (!name || addingColumn) return;
    setAddingColumn(true);
    setSaveError(null);
    try {
      const updated = await addColumn(boardId, name);
      setBoard(updated);
      setNewColumnName("");
    } catch {
      setSaveError("Could not add column. Try again.");
    } finally {
      setAddingColumn(false);
    }
  };

  const handleDeleteColumn = async (columnId: string) => {
    if (!board) return;
    setSaveError(null);
    try {
      const updated = await deleteColumn(boardId, columnId);
      setBoard(updated);
    } catch {
      setSaveError("Could not delete column. Try again.");
    }
  };

  const handleDeleteCard = (columnId: string, cardId: string) => {
    if (!board) return;
    const previous = board;
    const next: BoardData = {
      ...board,
      cards: Object.fromEntries(
        Object.entries(board.cards).filter(([id]) => id !== cardId)
      ),
      columns: board.columns.map((column) =>
        column.id === columnId
          ? {
              ...column,
              cardIds: column.cardIds.filter((id) => id !== cardId),
            }
          : column
      ),
    };
    setBoard(next);
    void persistBoard(next, previous);
  };

  if (loadError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6">
        <p className="text-sm text-red-600">{loadError}</p>
        <button
          type="button"
          onClick={retryLoad}
          className="rounded-full border border-[var(--stroke)] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--gray-text)] transition hover:border-[var(--navy-dark)] hover:text-[var(--navy-dark)]"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!board) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-[var(--gray-text)]">
        Loading board...
      </div>
    );
  }

  const activeCard = activeCardId ? board.cards[activeCardId] : null;

  return (
    <div className="relative flex min-h-screen overflow-hidden">
      <div className="relative min-w-0 flex-1 overflow-hidden">
        <div className="pointer-events-none absolute left-0 top-0 h-[420px] w-[420px] -translate-x-1/3 -translate-y-1/3 rounded-full bg-[radial-gradient(circle,_rgba(32,157,215,0.25)_0%,_rgba(32,157,215,0.05)_55%,_transparent_70%)]" />
        <div className="pointer-events-none absolute bottom-0 right-0 h-[520px] w-[520px] translate-x-1/4 translate-y-1/4 rounded-full bg-[radial-gradient(circle,_rgba(117,57,145,0.18)_0%,_rgba(117,57,145,0.05)_55%,_transparent_75%)]" />

        <main className="relative mx-auto flex min-h-screen max-w-[1500px] flex-col gap-6 px-4 pb-10 pt-6 lg:px-6 lg:pt-8">
          {saveError && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {saveError}
            </p>
          )}

          <header className="flex items-center justify-between gap-4 rounded-2xl border border-[var(--stroke)] bg-white/80 px-6 py-4 shadow-[var(--shadow)] backdrop-blur">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void onBackToBoards()}
                aria-label="Back to boards"
                className="flex items-center gap-1.5 rounded-full border border-[var(--stroke)] px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--gray-text)] transition hover:border-[var(--navy-dark)] hover:text-[var(--navy-dark)]"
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
                  <polyline points="15 18 9 12 15 6" />
                </svg>
                Boards
              </button>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.35em] text-[var(--gray-text)]">
                  Kanban Board
                </p>
                <h1 className="mt-0.5 font-display text-xl font-semibold text-[var(--navy-dark)]">
                  {boardName}
                </h1>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden text-sm text-[var(--gray-text)] sm:inline">
                Signed in as{" "}
                <span className="font-semibold text-[var(--primary-blue)]">{username}</span>
              </span>
              <button
                type="button"
                onClick={() => setShowActivity((v) => !v)}
                aria-label="Board activity"
                aria-expanded={showActivity}
                className="flex items-center gap-1.5 rounded-full border border-[var(--stroke)] px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--gray-text)] transition hover:border-[var(--navy-dark)] hover:text-[var(--navy-dark)]"
                data-testid="activity-toggle-btn"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                </svg>
                Activity
              </button>
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                aria-label="User settings"
                className="flex items-center gap-1.5 rounded-full border border-[var(--stroke)] px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--gray-text)] transition hover:border-[var(--navy-dark)] hover:text-[var(--navy-dark)]"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
                Settings
              </button>
              <button
                type="button"
                onClick={() => void onLogout()}
                className="flex items-center gap-1.5 rounded-full border border-[var(--stroke)] px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--gray-text)] transition hover:border-[var(--navy-dark)] hover:text-[var(--navy-dark)]"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                Log out
              </button>
            </div>
          </header>

          <BoardFilterBar filter={filter} onChange={setFilter} currentUsername={username} />

          {showActivity && (
            <div
              className="rounded-2xl border border-[var(--stroke)] bg-white/80 p-4 shadow-[var(--shadow)] backdrop-blur"
              data-testid="activity-panel"
            >
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]">
                  Recent Activity
                </h2>
                <button
                  type="button"
                  aria-label="Close activity"
                  onClick={() => setShowActivity(false)}
                  className="rounded-full p-1 text-[var(--gray-text)] hover:bg-[var(--surface)] hover:text-[var(--navy-dark)]"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
              <ActivityFeed boardId={boardId} />
            </div>
          )}

          <DndContext
            sensors={sensors}
            collisionDetection={kanbanCollisionDetection}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <div className="flex gap-4 overflow-x-auto pb-2">
              {board.columns.map((column) => (
                <div key={column.id} className="w-64 shrink-0">
                  <KanbanColumn
                    column={column}
                    cards={column.cardIds
                      .map((cardId) => board.cards[cardId])
                      .filter((card): card is Card => card !== undefined)
                      .filter((card) => cardMatchesFilter(card, filter, username))}
                    onRename={handleRenameColumn}
                    onAddCard={handleAddCard}
                    onDeleteCard={handleDeleteCard}
                    onEditCard={handleEditCard}
                    onDeleteColumn={handleDeleteColumn}
                  />
                </div>
              ))}
              <div className="w-56 shrink-0">
                <div className="flex flex-col gap-2 rounded-2xl border border-dashed border-[var(--stroke)] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]">
                    New Column
                  </p>
                  <input
                    value={newColumnName}
                    onChange={(e) => setNewColumnName(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") void handleAddColumn(); }}
                    placeholder="Column name"
                    className="rounded-xl border border-[var(--stroke)] bg-white px-3 py-2 text-sm text-[var(--navy-dark)] outline-none focus:border-[var(--primary-blue)]"
                    aria-label="New column name"
                  />
                  <button
                    type="button"
                    onClick={() => void handleAddColumn()}
                    disabled={addingColumn || !newColumnName.trim()}
                    className="rounded-full bg-[var(--secondary-purple)] px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-white transition hover:brightness-110 disabled:opacity-60"
                    data-testid="add-column-btn"
                  >
                    {addingColumn ? "Adding…" : "Add Column"}
                  </button>
                </div>
              </div>
            </div>
            <DragOverlay>
              {activeCard ? (
                <div className="w-[240px]">
                  <KanbanCardPreview card={activeCard} />
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        </main>
      </div>
      <AiChatSidebar boardId={boardId} onBoardUpdate={applyBoardFromAi} />
      {editingCard && (
        <CardDetailModal
          card={editingCard}
          boardId={boardId}
          username={username}
          onSave={handleSaveCard}
          onClose={() => setEditingCard(null)}
        />
      )}
      {showSettings && (
        <UserSettingsModal
          username={username}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
};
