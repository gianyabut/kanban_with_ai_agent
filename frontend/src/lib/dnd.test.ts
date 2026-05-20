import { resolveDropTargetId } from "@/lib/dnd";

describe("resolveDropTargetId", () => {
  it("returns over id when it differs from the active card", () => {
    expect(
      resolveDropTargetId("card-3", { id: "col-done" } as never, null)
    ).toBe("col-done");
  });

  it("falls back to collisions when over is the active card", () => {
    expect(
      resolveDropTargetId(
        "card-3",
        { id: "card-3" } as never,
        [{ id: "card-3" }, { id: "col-done" }]
      )
    ).toBe("col-done");
  });

  it("returns null when only the active card is a collision target", () => {
    expect(
      resolveDropTargetId("card-3", { id: "card-3" } as never, [
        { id: "card-3" },
      ])
    ).toBeNull();
  });
});
