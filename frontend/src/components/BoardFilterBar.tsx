"use client";

import clsx from "clsx";
import { LABEL_OPTIONS, type Priority } from "@/lib/kanban";

export type BoardFilter = {
  search: string;
  priority: Priority | "all";
  overdue: boolean;
  assignee: "all" | "mine" | "unassigned";
  label: string | "all";
};

export const DEFAULT_FILTER: BoardFilter = {
  search: "",
  priority: "all",
  overdue: false,
  assignee: "all",
  label: "all",
};

export const isFilterActive = (f: BoardFilter) =>
  f.search.trim() !== "" || f.priority !== "all" || f.overdue || f.assignee !== "all" || f.label !== "all";

type BoardFilterBarProps = {
  filter: BoardFilter;
  onChange: (filter: BoardFilter) => void;
  currentUsername?: string;
};

const PRIORITIES: { value: Priority | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
  { value: "none", label: "No priority" },
];

export const BoardFilterBar = ({ filter, onChange, currentUsername }: BoardFilterBarProps) => {
  const active = isFilterActive(filter);

  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="board-filter-bar">
      <div className="relative flex items-center">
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
          className="pointer-events-none absolute left-3 text-[var(--gray-text)]"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          type="search"
          aria-label="Search cards"
          value={filter.search}
          onChange={(e) => onChange({ ...filter, search: e.target.value })}
          placeholder="Search cards…"
          className="rounded-full border border-[var(--stroke)] bg-white py-1.5 pl-8 pr-3 text-xs text-[var(--navy-dark)] outline-none placeholder:text-[var(--gray-text)] focus:border-[var(--primary-blue)]"
        />
      </div>

      <select
        aria-label="Filter by priority"
        value={filter.priority}
        onChange={(e) => onChange({ ...filter, priority: e.target.value as Priority | "all" })}
        className="rounded-full border border-[var(--stroke)] bg-white px-3 py-1.5 text-xs text-[var(--navy-dark)] outline-none focus:border-[var(--primary-blue)]"
      >
        {PRIORITIES.map((p) => (
          <option key={p.value} value={p.value}>
            {p.label}
          </option>
        ))}
      </select>

      <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--stroke)] bg-white px-3 py-1.5 text-xs text-[var(--navy-dark)] transition hover:border-red-400">
        <input
          type="checkbox"
          checked={filter.overdue}
          onChange={(e) => onChange({ ...filter, overdue: e.target.checked })}
          className="h-3 w-3 accent-red-500"
          aria-label="Show overdue only"
        />
        Overdue
      </label>

      {currentUsername && (
        <select
          aria-label="Filter by assignee"
          value={filter.assignee}
          onChange={(e) => onChange({ ...filter, assignee: e.target.value as BoardFilter["assignee"] })}
          className="rounded-full border border-[var(--stroke)] bg-white px-3 py-1.5 text-xs text-[var(--navy-dark)] outline-none focus:border-[var(--primary-blue)]"
        >
          <option value="all">All assignees</option>
          <option value="mine">Assigned to me</option>
          <option value="unassigned">Unassigned</option>
        </select>
      )}

      <select
        aria-label="Filter by label"
        value={filter.label}
        onChange={(e) => onChange({ ...filter, label: e.target.value })}
        className="rounded-full border border-[var(--stroke)] bg-white px-3 py-1.5 text-xs text-[var(--navy-dark)] outline-none focus:border-[var(--primary-blue)]"
      >
        <option value="all">All labels</option>
        {LABEL_OPTIONS.map((opt) => (
          <option key={opt.id} value={opt.id}>
            {opt.label}
          </option>
        ))}
      </select>

      {active && (
        <button
          type="button"
          onClick={() => onChange(DEFAULT_FILTER)}
          className={clsx(
            "rounded-full border px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition",
            "border-[var(--primary-blue)] text-[var(--primary-blue)] hover:bg-[var(--primary-blue)] hover:text-white"
          )}
        >
          Clear
        </button>
      )}
    </div>
  );
};
