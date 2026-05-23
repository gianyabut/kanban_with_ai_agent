export type Priority = "none" | "low" | "medium" | "high";

export const LABEL_OPTIONS = [
  { id: "bug", label: "Bug", color: "bg-red-100 text-red-700" },
  { id: "feature", label: "Feature", color: "bg-blue-100 text-blue-700" },
  { id: "design", label: "Design", color: "bg-purple-100 text-purple-700" },
  { id: "docs", label: "Docs", color: "bg-green-100 text-green-700" },
  { id: "backend", label: "Backend", color: "bg-slate-100 text-slate-700" },
  { id: "frontend", label: "Frontend", color: "bg-teal-100 text-teal-700" },
  { id: "urgent", label: "Urgent", color: "bg-orange-100 text-orange-700" },
] as const;

export type LabelId = (typeof LABEL_OPTIONS)[number]["id"];

export type Card = {
  id: string;
  title: string;
  details: string;
  priority: Priority;
  due_date: string | null;
  assignee: string | null;
  labels: string[];
};

export type Column = {
  id: string;
  title: string;
  cardIds: string[];
};

export type BoardData = {
  columns: Column[];
  cards: Record<string, Card>;
};

const mkCard = (
  id: string,
  title: string,
  details: string,
  priority: Priority = "none",
  due_date: string | null = null
): Card => ({ id, title, details, priority, due_date, assignee: null, labels: [] });

export const initialData: BoardData = {
  columns: [
    { id: "col-backlog", title: "Backlog", cardIds: ["card-1", "card-2"] },
    { id: "col-discovery", title: "Discovery", cardIds: ["card-3"] },
    { id: "col-progress", title: "In Progress", cardIds: ["card-4", "card-5"] },
    { id: "col-review", title: "Review", cardIds: ["card-6"] },
    { id: "col-done", title: "Done", cardIds: ["card-7", "card-8"] },
  ],
  cards: {
    "card-1": mkCard("card-1", "Align roadmap themes", "Draft quarterly themes with impact statements and metrics.", "high"),
    "card-2": mkCard("card-2", "Gather customer signals", "Review support tags, sales notes, and churn feedback."),
    "card-3": mkCard("card-3", "Prototype analytics view", "Sketch initial dashboard layout and key drill-downs.", "medium"),
    "card-4": mkCard("card-4", "Refine status language", "Standardize column labels and tone across the board."),
    "card-5": mkCard("card-5", "Design card layout", "Add hierarchy and spacing for scanning dense lists.", "low"),
    "card-6": mkCard("card-6", "QA micro-interactions", "Verify hover, focus, and loading states."),
    "card-7": mkCard("card-7", "Ship marketing page", "Final copy approved and asset pack delivered."),
    "card-8": mkCard("card-8", "Close onboarding sprint", "Document release notes and share internally."),
  },
};

const isColumnId = (columns: Column[], id: string) =>
  columns.some((column) => column.id === id);

const findColumnId = (columns: Column[], id: string) => {
  if (isColumnId(columns, id)) {
    return id;
  }
  return columns.find((column) => column.cardIds.includes(id))?.id;
};

export const moveCard = (
  columns: Column[],
  activeId: string,
  overId: string
): Column[] => {
  const activeColumnId = findColumnId(columns, activeId);
  const overColumnId = findColumnId(columns, overId);

  if (!activeColumnId || !overColumnId) {
    return columns;
  }

  const activeColumn = columns.find((column) => column.id === activeColumnId);
  const overColumn = columns.find((column) => column.id === overColumnId);

  if (!activeColumn || !overColumn) {
    return columns;
  }

  const isOverColumn = isColumnId(columns, overId);

  if (activeColumnId === overColumnId) {
    if (isOverColumn) {
      const nextCardIds = activeColumn.cardIds.filter(
        (cardId) => cardId !== activeId
      );
      nextCardIds.push(activeId);
      return columns.map((column) =>
        column.id === activeColumnId
          ? { ...column, cardIds: nextCardIds }
          : column
      );
    }

    const oldIndex = activeColumn.cardIds.indexOf(activeId);
    const newIndex = activeColumn.cardIds.indexOf(overId);

    if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) {
      return columns;
    }

    const nextCardIds = [...activeColumn.cardIds];
    nextCardIds.splice(oldIndex, 1);
    nextCardIds.splice(newIndex, 0, activeId);

    return columns.map((column) =>
      column.id === activeColumnId
        ? { ...column, cardIds: nextCardIds }
        : column
    );
  }

  const activeIndex = activeColumn.cardIds.indexOf(activeId);
  if (activeIndex === -1) {
    return columns;
  }

  const nextActiveCardIds = [...activeColumn.cardIds];
  nextActiveCardIds.splice(activeIndex, 1);

  const nextOverCardIds = [...overColumn.cardIds];
  if (isOverColumn) {
    nextOverCardIds.push(activeId);
  } else {
    const overIndex = overColumn.cardIds.indexOf(overId);
    const insertIndex = overIndex === -1 ? nextOverCardIds.length : overIndex;
    nextOverCardIds.splice(insertIndex, 0, activeId);
  }

  return columns.map((column) => {
    if (column.id === activeColumnId) {
      return { ...column, cardIds: nextActiveCardIds };
    }
    if (column.id === overColumnId) {
      return { ...column, cardIds: nextOverCardIds };
    }
    return column;
  });
};

export const createId = (prefix: string) => {
  const randomPart = Math.random().toString(36).slice(2, 8);
  const timePart = Date.now().toString(36);
  return `${prefix}-${randomPart}${timePart}`;
};
