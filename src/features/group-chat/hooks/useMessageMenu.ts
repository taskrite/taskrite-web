import React from 'react';
import type { ChatMessage } from '../types';
import { menuPosition, type Point } from './logic/overlayPosition';

type OpenMenu = Point & { messageId: string };

/** The action menu of a message, opened by right click, by keyboard or from the message's toolbar. */
export function useMessageMenu(conversationId: number | null, messages: ChatMessage[], closeOtherOverlays: () => void) {
  const [menu, setMenu] = React.useState<OpenMenu | null>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);
  /** Gets the focus back when the menu closes. */
  const openerRef = React.useRef<HTMLElement | null>(null);
  const message = React.useMemo(
    () => (menu ? (messages.find(candidate => candidate.id === menu.messageId) ?? null) : null),
    [menu, messages],
  );

  const toggle = (messageId: string, position: Point) => {
    closeOtherOverlays();
    setMenu(current => (current?.messageId === messageId ? null : { messageId, ...position }));
  };

  const openFromPointer = (event: React.MouseEvent, messageId: string) => {
    // Controls and links inside the message keep the browser's own menu.
    const target = event.target as HTMLElement | null;
    if (target?.closest('button, a, textarea, input, select, [data-no-message-context="true"]')) return;
    event.preventDefault();
    event.stopPropagation();
    openerRef.current = event.currentTarget as HTMLElement;
    toggle(messageId, menuPosition({ x: event.clientX, y: event.clientY }));
  };

  const openFromKeyboard = (event: React.KeyboardEvent, messageId: string) => {
    if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
    event.preventDefault();
    openerRef.current = event.target as HTMLElement;
    const row = event.currentTarget.getBoundingClientRect();
    closeOtherOverlays();
    setMenu({ messageId, ...menuPosition({ x: row.left + 40, y: row.top + 24 }) });
  };

  const openFromButton = (messageId: string, button: HTMLButtonElement) => {
    openerRef.current = button;
    const { right, bottom } = button.getBoundingClientRect();
    toggle(messageId, menuPosition({ x: right - 210, y: bottom + 4 }));
  };

  const close = React.useCallback(() => setMenu(null), []);
  React.useEffect(() => close(), [close, conversationId]);

  return { menu, message, menuRef, openerRef, openFromPointer, openFromKeyboard, openFromButton, close };
}

export type MessageMenu = ReturnType<typeof useMessageMenu>;
