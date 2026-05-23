"use client";

import { useEffect, useState } from "react";
import { fetchActivity, type ActivityEntry } from "@/lib/api";

type ActivityFeedProps = {
  boardId: number;
};

const ACTION_LABELS: Record<string, (entry: ActivityEntry) => string> = {
  column_added: (e) => `added column "${e.target_name}"`,
  column_deleted: (e) => `deleted column "${e.target_name}"`,
  column_renamed: (e) => `renamed column to "${e.target_name}"`,
  board_renamed: (e) => `renamed board to "${e.target_name}"`,
  member_added: (e) => `added ${e.target_name} as member`,
  member_removed: (e) => `removed ${e.target_name} from board`,
  card_added: (e) => `added card "${e.target_name}"`,
  card_deleted: (e) => `deleted card "${e.target_name}"`,
  card_moved: (e) => {
    const from = typeof e.extra?.from === "string" ? e.extra.from : null;
    const to = typeof e.extra?.to === "string" ? e.extra.to : null;
    return from && to
      ? `moved "${e.target_name}" from "${from}" to "${to}"`
      : `moved card "${e.target_name}"`;
  },
};

const formatTime = (dateStr: string): string => {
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

export const ActivityFeed = ({ boardId }: ActivityFeedProps) => {
  const [entries, setEntries] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    void fetchActivity(boardId)
      .then(setEntries)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [boardId]);

  if (loading) {
    return (
      <p className="text-xs text-[var(--gray-text)]" aria-label="Loading activity">
        Loading...
      </p>
    );
  }

  if (error) {
    return (
      <p className="text-xs text-red-600" role="alert">
        {error}
      </p>
    );
  }

  if (entries.length === 0) {
    return (
      <p className="text-xs text-[var(--gray-text)]">No activity yet.</p>
    );
  }

  return (
    <ul aria-label="Board activity" className="space-y-2">
      {entries.map((entry) => {
        const descFn = ACTION_LABELS[entry.action];
        const desc = descFn ? descFn(entry) : entry.action.replace(/_/g, " ");
        return (
          <li
            key={entry.id}
            className="flex flex-col gap-0.5 rounded-xl border border-[var(--stroke)] bg-[var(--surface)] px-3 py-2"
            data-testid={`activity-${entry.id}`}
          >
            <div className="flex items-center gap-1.5 text-xs">
              <span className="font-semibold text-[var(--primary-blue)]">
                {entry.username}
              </span>
              <span className="text-[var(--gray-text)]">{desc}</span>
            </div>
            <span className="text-[10px] text-[var(--gray-text)]">
              {formatTime(entry.created_at)}
            </span>
          </li>
        );
      })}
    </ul>
  );
};
