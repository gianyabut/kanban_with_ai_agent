import type { Collision, DragEndEvent } from "@dnd-kit/core";
import { closestCenter, pointerWithin } from "@dnd-kit/core";

/** Prefer pointer position, then center distance — works better for sparse columns. */
export const kanbanCollisionDetection = (
  args: Parameters<typeof pointerWithin>[0]
) => {
  const pointerHits = pointerWithin(args);
  if (pointerHits.length > 0) {
    return pointerHits;
  }
  return closestCenter(args);
};

/** When a column has one card, closestCorners often picks the card itself as `over`. */
export const resolveDropTargetId = (
  activeId: string,
  over: DragEndEvent["over"],
  collisions: Collision[] | null
): string | null => {
  const overId = over ? String(over.id) : null;
  if (overId && overId !== activeId) {
    return overId;
  }
  const alternate = collisions?.find((collision) => collision.id !== activeId);
  return alternate ? String(alternate.id) : null;
};
