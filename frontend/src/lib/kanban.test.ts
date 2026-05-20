import { createId, moveCard, type Column } from "@/lib/kanban";

describe("createId", () => {
  it("returns ids with the given prefix", () => {
    const id = createId("card");
    expect(id.startsWith("card-")).toBe(true);
  });

  it("returns unique ids", () => {
    const a = createId("card");
    const b = createId("card");
    expect(a).not.toBe(b);
  });
});

describe("moveCard", () => {
  const baseColumns: Column[] = [
    { id: "col-a", title: "A", cardIds: ["card-1", "card-2"] },
    { id: "col-b", title: "B", cardIds: ["card-3"] },
  ];

  it("reorders cards in the same column", () => {
    const result = moveCard(baseColumns, "card-2", "card-1");
    expect(result[0].cardIds).toEqual(["card-2", "card-1"]);
  });

  it("moves cards to another column", () => {
    const result = moveCard(baseColumns, "card-2", "card-3");
    expect(result[0].cardIds).toEqual(["card-1"]);
    expect(result[1].cardIds).toEqual(["card-2", "card-3"]);
  });

  it("drops cards to the end of a column", () => {
    const result = moveCard(baseColumns, "card-1", "col-b");
    expect(result[0].cardIds).toEqual(["card-2"]);
    expect(result[1].cardIds).toEqual(["card-3", "card-1"]);
  });

  it("returns columns unchanged when active id is unknown", () => {
    const result = moveCard(baseColumns, "missing", "card-1");
    expect(result).toEqual(baseColumns);
  });

  it("returns columns unchanged when over id is unknown", () => {
    const result = moveCard(baseColumns, "card-1", "missing");
    expect(result).toEqual(baseColumns);
  });

  it("moves a card to the end when dropped on its own column header", () => {
    const result = moveCard(baseColumns, "card-1", "col-a");
    expect(result[0].cardIds).toEqual(["card-2", "card-1"]);
  });

  it("no-ops when reordering to the same index", () => {
    const result = moveCard(baseColumns, "card-1", "card-1");
    expect(result).toEqual(baseColumns);
  });

  it("moves the only card out of a single-card column", () => {
    const columns: Column[] = [
      { id: "col-discovery", title: "Discovery", cardIds: ["card-3"] },
      { id: "col-done", title: "Done", cardIds: ["card-7"] },
    ];
    const result = moveCard(columns, "card-3", "col-done");
    expect(result[0].cardIds).toEqual([]);
    expect(result[1].cardIds).toEqual(["card-7", "card-3"]);
  });

  it("moves a card into a single-card column before the existing card", () => {
    const columns: Column[] = [
      { id: "col-backlog", title: "Backlog", cardIds: ["card-1"] },
      { id: "col-review", title: "Review", cardIds: ["card-6"] },
    ];
    const result = moveCard(columns, "card-1", "card-6");
    expect(result[0].cardIds).toEqual([]);
    expect(result[1].cardIds).toEqual(["card-1", "card-6"]);
  });
});
