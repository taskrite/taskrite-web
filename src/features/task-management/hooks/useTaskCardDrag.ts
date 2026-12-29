import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type RefObject } from 'react';
import type { Task } from '../types';

/** A press becomes a drag after this much movement (px) or this long a hold (ms). */
const DRAG_DISTANCE = 5;
const DRAG_HOLD_MS = 150;
/** A release within this time without a drag is a click that opens the task. */
const CLICK_MS = 200;

const SCROLL_EDGE = 80;
const SCROLL_STEP = 15;
const SCROLL_INTERVAL_MS = 30;

const setPageTextSelection = (value: 'none' | 'auto') => {
  document.body.style.userSelect = value;
  document.body.style.setProperty('-webkit-user-select', value);
};

type TaskCardDragOptions = {
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  onTaskClick: (task: Task) => void;
};

/** Drags a card with the mouse and scrolls the board while the pointer is near its left or right edge. */
export function useTaskCardDrag({ scrollContainerRef, onTaskClick }: TaskCardDragOptions) {
  const [draggedTask, setDraggedTask] = useState<Task | null>(null);
  const [dragSource, setDragSource] = useState<number | undefined>(undefined);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const pressedTaskRef = useRef<Task | null>(null);
  const pressedAtRef = useRef(0);
  const pressedPosRef = useRef({ x: 0, y: 0 });
  const isDraggingRef = useRef(false);
  const scrollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopAutoScroll = () => {
    if (!scrollIntervalRef.current) return;
    clearInterval(scrollIntervalRef.current);
    scrollIntervalRef.current = null;
  };

  const startAutoScroll = (scroll: () => void) => {
    scrollIntervalRef.current = setInterval(scroll, SCROLL_INTERVAL_MS);
  };

  const autoScrollNearEdge = (container: HTMLElement, pointerX: number) => {
    const { left, right } = container.getBoundingClientRect();
    const canScrollLeft = () => container.scrollLeft > 0;
    const canScrollRight = () => container.scrollLeft < container.scrollWidth - container.clientWidth;

    stopAutoScroll();
    if (pointerX - left < SCROLL_EDGE && canScrollLeft()) {
      startAutoScroll(() => {
        if (canScrollLeft()) container.scrollLeft -= SCROLL_STEP;
      });
    } else if (right - pointerX < SCROLL_EDGE && canScrollRight()) {
      startAutoScroll(() => {
        if (canScrollRight()) container.scrollLeft += SCROLL_STEP;
      });
    }
  };

  const cleanupDragState = () => {
    stopAutoScroll();
    pressedTaskRef.current = null;
    isDraggingRef.current = false;
    pressedAtRef.current = 0;
    setPageTextSelection('auto');
    setDraggedTask(null);
    setDragSource(undefined);
  };

  const handleMouseDown = (event: ReactMouseEvent, task: Task) => {
    if (event.button !== 0) return; // Only left mouse button
    event.preventDefault();

    pressedAtRef.current = Date.now();
    pressedPosRef.current = { x: event.clientX, y: event.clientY };
    pressedTaskRef.current = task;
    isDraggingRef.current = false;
    setPageTextSelection('none');
    setMousePos({ x: event.clientX, y: event.clientY });
  };

  const handleMouseMove = (event: ReactMouseEvent) => {
    if (pressedTaskRef.current && !isDraggingRef.current) {
      const heldFor = Date.now() - pressedAtRef.current;
      const movedBy = Math.hypot(event.clientX - pressedPosRef.current.x, event.clientY - pressedPosRef.current.y);
      if (movedBy > DRAG_DISTANCE || heldFor > DRAG_HOLD_MS) {
        isDraggingRef.current = true;
        setDraggedTask(pressedTaskRef.current);
        setDragSource(pressedTaskRef.current.productColumnId || undefined);
      }
    }

    if (!draggedTask) return;
    setMousePos({ x: event.clientX, y: event.clientY });
    if (scrollContainerRef.current) autoScrollNearEdge(scrollContainerRef.current, event.clientX);
  };

  const handleMouseUpOnTask = (task: Task) => {
    const heldFor = Date.now() - pressedAtRef.current;
    if (!isDraggingRef.current && heldFor < CLICK_MS && pressedTaskRef.current?.id === task.id) onTaskClick(task);
    cleanupDragState();
  };

  useEffect(() => {
    const cancel = () => {
      if (pressedTaskRef.current || isDraggingRef.current) cleanupDragState();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') cancel();
    };
    // Window mouseup also covers releases outside the board. Column drop handlers
    // run first during bubbling and retain their captured mutation intent.
    window.addEventListener('mouseup', cancel);
    window.addEventListener('blur', cancel);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('mouseup', cancel);
      window.removeEventListener('blur', cancel);
      window.removeEventListener('keydown', onKeyDown, true);
      if (scrollIntervalRef.current) clearInterval(scrollIntervalRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cleanupDragState only touches refs and state setters
  }, []);

  return { draggedTask, dragSource, mousePos, cleanupDragState, handleMouseDown, handleMouseMove, handleMouseUpOnTask };
}
