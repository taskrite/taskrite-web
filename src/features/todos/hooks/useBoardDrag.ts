import React from 'react';
import type { Status } from '../types';

/** Browsers fire a click right after a drag; one that follows this closely must not open the card. */
const CLICK_AFTER_DRAG_MS = 250;

export function useBoardDrag(moveTodo: (todoId: number, status: Status, beforeTodoId: number | null) => void) {
  const [draggedId, setDraggedId] = React.useState<number | null>(null);
  const [overStatus, setOverStatus] = React.useState<Status | null>(null);
  const [overTodoId, setOverTodoId] = React.useState<number | null>(null);
  const lastDragAt = React.useRef(0);

  const clear = () => {
    setDraggedId(null);
    setOverStatus(null);
    setOverTodoId(null);
  };

  return {
    draggedId,
    overStatus,
    overTodoId,
    start: (todoId: number) => {
      lastDragAt.current = Date.now();
      setDraggedId(todoId);
    },
    overColumn: (status: Status) => setOverStatus(status),
    overCard: (status: Status, todoId: number) => {
      setOverStatus(status);
      setOverTodoId(todoId);
    },
    leaveColumn: () => {
      setOverStatus(null);
      setOverTodoId(null);
    },
    drop: (status: Status, beforeTodoId: number | null) => {
      if (!draggedId) return;
      moveTodo(draggedId, status, beforeTodoId);
      clear();
    },
    end: () => {
      lastDragAt.current = Date.now();
      clear();
    },
    isClickAfterDrag: () => Date.now() - lastDragAt.current < CLICK_AFTER_DRAG_MS,
  };
}

export type BoardDrag = ReturnType<typeof useBoardDrag>;
