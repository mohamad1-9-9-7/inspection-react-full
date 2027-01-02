// src/pages/dashboard/SortableFavs.jsx
// The pinned cards on the home dashboard, reordered by dragging a handle.
// Built on dnd-kit (core + sortable). The whole card is NOT the drag target:
// only the ⠿ handle is, so clicks on the card still open it. The order is
// saved through moveFav() in dashboardPrefs.js, so it follows the account.
import React from "react";
import { DndContext, PointerSensor, KeyboardSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { moveFav } from "./dashboardPrefs";

export default function SortableFavs({ roles, renderCard }) {
  const sensors = useSensors(
    // distance: a few pixels of movement before a drag starts, so a plain click still opens the card.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const onDragEnd = ({ active, over }) => {
    if (over && active.id !== over.id) moveFav(active.id, over.id);
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={roles.map((r) => r.id)} strategy={rectSortingStrategy}>
        <section className="ndx-grid">
          {roles.map((role, i) => (
            <SortableFav key={role.id} id={role.id} big={role.big}>
              {(handle) => renderCard(role, i, handle)}
            </SortableFav>
          ))}
        </section>
      </SortableContext>
    </DndContext>
  );
}

function SortableFav({ id, big, children }) {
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
