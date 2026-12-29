import type React from 'react';
import { useRef, useState } from 'react';

export type Corner = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
const CORNERS: Corner[] = ['bottom-right', 'bottom-left', 'top-left', 'top-right'];
const CORNER_KEY = 'taskrite.calls.floatingCorner';
const readCorner = (): Corner => {
  try {
    const value = window.localStorage.getItem(CORNER_KEY);
    return CORNERS.includes(value as Corner) ? (value as Corner) : 'bottom-right';
  } catch {
    return 'bottom-right';
  }
};
const saveCorner = (corner: Corner) => {
  try {
    window.localStorage.setItem(CORNER_KEY, corner);
  } catch {
    /* Storage may be disabled. */
  }
};

/** Floating call cards are dragged by a handle and snap to the nearest screen corner, which is remembered. */
export function useFloatingCorner() {
  const [corner, setCorner] = useState<Corner>(readCorner);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const offset = useRef({ x: 0, y: 0 });
  const place = (next: Corner) => {
    setCorner(next);
    saveCorner(next);
  };
  const next = () => place(CORNERS[(CORNERS.indexOf(corner) + 1) % CORNERS.length]);
  const handle = {
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || !card.current) return;
      const box = card.current.getBoundingClientRect();
      offset.current = { x: event.clientX - box.left, y: event.clientY - box.top };
      event.currentTarget.setPointerCapture?.(event.pointerId);
      setDrag({ x: box.left, y: box.top });
    },
    onPointerMove: (event: React.PointerEvent<HTMLElement>) => {
      if (drag) setDrag({ x: event.clientX - offset.current.x, y: event.clientY - offset.current.y });
    },
    onPointerUp: (event: React.PointerEvent<HTMLElement>) => {
      if (!drag) return;
      const right = event.clientX > window.innerWidth / 2,
        bottom = event.clientY > window.innerHeight / 2;
      place(`${bottom ? 'bottom' : 'top'}-${right ? 'right' : 'left'}` as Corner);
      setDrag(null);
    },
    onPointerCancel: () => setDrag(null),
  };
  const style: React.CSSProperties | undefined = drag
    ? { left: drag.x, top: drag.y, right: 'auto', bottom: 'auto' }
    : undefined;
  return { card, corner, dragging: Boolean(drag), style, handle, next };
}
