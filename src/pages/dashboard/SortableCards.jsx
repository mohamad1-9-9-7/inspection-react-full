// src/pages/dashboard/SortableCards.jsx
// A grid of dashboard cards that can be reordered by dragging their ⠿ grip.
// Built on dnd-kit (core + sortable). The whole card is NOT the drag target:
// only the grip is, so clicks on the card still open it. Each grid is its own
// drag area: a card moves inside its section, and onMove saves the order.
import React from "react";
import { DndContext, PointerSensor, KeyboardSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";

/**
 * roles: the cards in the order shown
 * renderCard(role, index, handle): the card markup; handle goes to its grip
 * onMove(fromId, toId): called when a card is dropped on another card in this grid
 * sectionProps: extra props for the <section> (aria-label, style)
 */
export default function SortableCards({ roles, renderCard, onMove, sectionProps = {} }) {
  const sensors = useSensors(
    // distance: a few pixels of movement before a drag starts, so a plain click still opens the card.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const onDragEnd = ({ active, over }) => {
    if (over && active.id !== over.id) onMove(active.id, over.id);
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={roles.map((r) => r.id)} strategy={rectSortingStrategy}>
        <section className="ndx-grid" {...sectionProps}>
          {roles.map((role, i) => (
            <SortableCard key={role.id} id={role.id} big={role.big}>
              {(handle) => renderCard(role, i, handle)}
            </SortableCard>
          ))}
        </section>
      </SortableContext>
    </DndContext>
  );
}

function SortableCard({ id, big, children }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = {
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    transition,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`ndx-sortable${big ? " big" : ""}${isDragging ? " dragging" : ""}`}
    >
      {children({ setActivatorNodeRef, attributes, listeners })}
    </div>
  );
}
