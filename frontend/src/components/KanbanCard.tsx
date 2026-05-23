import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import clsx from "clsx";
import { LABEL_OPTIONS, type Card } from "@/lib/kanban";

type KanbanCardProps = {
  card: Card;
  onDelete: (cardId: string) => void;
  onEdit: (card: Card) => void;
};

const PRIORITY_DOT: Record<string, string> = {
  high: "bg-red-500",
  medium: "bg-yellow-400",
  low: "bg-green-500",
  none: "",
};

const formatDueDate = (due: string | null): string | null => {
  if (!due) return null;
  try {
    return new Date(due + "T00:00:00").toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  } catch {
    return due;
  }
};

const isDueUrgent = (due: string | null): boolean => {
  if (!due) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dueDate = new Date(due + "T00:00:00");
  const diffDays = Math.floor((dueDate.getTime() - today.getTime()) / 86400000);
  return diffDays <= 2;
};

export const KanbanCard = ({ card, onDelete, onEdit }: KanbanCardProps) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: card.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const dot = PRIORITY_DOT[card.priority] ?? "";
  const dueFmt = formatDueDate(card.due_date);
  const urgent = isDueUrgent(card.due_date);

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={clsx(
        "group rounded-2xl border border-transparent bg-white px-4 py-3 shadow-[0_12px_24px_rgba(3,33,71,0.08)]",
        "transition-all duration-150",
        isDragging && "opacity-60 shadow-[0_18px_32px_rgba(3,33,71,0.16)]"
      )}
      {...attributes}
      {...listeners}
      data-testid={`card-${card.id}`}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => onEdit(card)}
          className="min-w-0 flex-1 text-left"
          aria-label={`Edit ${card.title}`}
        >
          <div className="flex items-center gap-1.5">
            {dot && (
              <span className={clsx("mt-0.5 h-2 w-2 shrink-0 rounded-full", dot)} aria-hidden="true" />
            )}
            <h4 className="font-display text-sm font-semibold leading-5 text-[var(--navy-dark)]">
              {card.title}
            </h4>
          </div>
          <p className="mt-1 line-clamp-2 text-xs leading-5 text-[var(--gray-text)]">
            {card.details}
          </p>
          {dueFmt && (
            <p
              className={clsx(
                "mt-1.5 text-[10px] font-semibold uppercase tracking-wider",
                urgent ? "text-red-500" : "text-[var(--gray-text)]"
              )}
            >
              Due {dueFmt}
            </p>
          )}
          {card.labels && card.labels.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {card.labels.map((labelId) => {
                const opt = LABEL_OPTIONS.find((o) => o.id === labelId);
                if (!opt) return null;
                return (
                  <span
                    key={labelId}
                    className={clsx(
                      "rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide",
                      opt.color
                    )}
                  >
                    {opt.label}
                  </span>
                );
              })}
            </div>
          )}
          {card.assignee && (
            <p className="mt-1.5 flex items-center gap-1 text-[10px] text-[var(--gray-text)]">
              <span
                className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[var(--primary-blue)]/20 text-[9px] font-bold uppercase text-[var(--primary-blue)]"
                aria-hidden="true"
              >
                {card.assignee[0]}
              </span>
              {card.assignee}
            </p>
          )}
        </button>
        <button
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => onDelete(card.id)}
          className="mt-0.5 shrink-0 rounded-full p-1 text-[var(--gray-text)] opacity-0 transition-all hover:bg-red-50 hover:text-red-500 group-hover:opacity-100 focus-visible:opacity-100"
          aria-label={`Remove ${card.title}`}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="14"
            height="14"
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
      </div>
    </article>
  );
};
