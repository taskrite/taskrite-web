import React from 'react';
import { createPortal } from 'react-dom';
import './PopoverMenu.css';

/**
 * Small accessible action menu rendered in a portal (so card overflow never clips it), positioned under its
 * trigger. Keyboard: Arrow keys / Home / End move between items, Escape closes and returns focus to the trigger.
 * The open state stays with the caller (controlled), matching the previous MUI Menu usage.
 */
export type PopoverMenuItem = {
  key: string;
  label: React.ReactNode;
  icon?: React.ReactNode;
  tone?: 'default' | 'danger';
  onSelect: () => void;
  /** Draw a divider above this item. */
  separated?: boolean;
};

type Props = {
  id: string;
  anchor: HTMLElement | null;
  labelledBy: string;
  items: PopoverMenuItem[];
  onClose: () => void;
};

export function PopoverMenu({ id, anchor, labelledBy, items, onClose }: Props) {
  const menuRef = React.useRef<HTMLDivElement>(null);
  const [position, setPosition] = React.useState<{ top: number; right: number } | null>(null);

  React.useLayoutEffect(() => {
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    // Open upward when the menu would run past the bottom of the viewport (for example rows near the page end).
    const menuHeight = menuRef.current?.offsetHeight ?? 0;
    const below = rect.bottom + 6;
    const fitsBelow = below + menuHeight <= window.innerHeight - 8;
    const above = rect.top - 6 - menuHeight;
    const top = fitsBelow || above < 8 ? below : above;
    setPosition({ top, right: Math.max(8, window.innerWidth - rect.right) });
  }, [anchor, items.length]);

  React.useEffect(() => {
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target) || anchor?.contains(target)) return;
      onClose();
    };
    const onScrollOrResize = () => onClose();
    document.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [anchor, onClose]);

  const close = () => {
    onClose();
    anchor?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    event.stopPropagation();
    const entries = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    const index = entries.indexOf(document.activeElement as HTMLElement);
    const focusAt = (next: number) => entries[(next + entries.length) % entries.length]?.focus();
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      focusAt(index + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      focusAt(index - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusAt(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusAt(entries.length - 1);
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault();
      close();
    }
  };

  return createPortal(
    <div
      ref={menuRef}
      id={id}
      role="menu"
      tabIndex={-1}
      aria-labelledby={labelledBy}
      className="tr-popover-menu"
      style={position ? { top: position.top, right: position.right } : { visibility: 'hidden' }}
      onKeyDown={onKeyDown}
      onPointerDown={event => event.stopPropagation()}
      onMouseDown={event => event.stopPropagation()}
      onMouseUp={event => event.stopPropagation()}
      onClick={event => event.stopPropagation()}
    >
      {items.map(item => (
        <React.Fragment key={item.key}>
          {item.separated && <div role="separator" className="tr-popover-menu__separator" />}
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            className="tr-popover-menu__item"
            data-tone={item.tone ?? 'default'}
            onClick={() => {
              item.onSelect();
              onClose();
            }}
          >
            {item.icon}
            {item.label}
          </button>
        </React.Fragment>
      ))}
    </div>,
    document.body,
  );
}

export default PopoverMenu;
