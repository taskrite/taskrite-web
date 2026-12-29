import React from 'react';
import ExpandMoreOutlinedIcon from '@/components/icons/material/ExpandMoreOutlined';
import { useOpensUpward } from '@/hooks/useMenuPlacement';
import CheckOutlinedIcon from '@/components/icons/material/CheckOutlined';

export type SupportMenuItem = {
  key: string;
  label: React.ReactNode;
  onSelect: () => void;
  checked?: boolean;
  disabled?: boolean;
};

/**
 * Small menu-button used in the ticket header (status, priority, more actions).
 * Keyboard: Enter/Space/ArrowDown open, arrows/Home/End move, Escape closes and returns focus.
 */
export function SupportMenuButton({
  label,
  ariaLabel,
  items,
  disabled,
  className = '',
  align = 'start',
  showChevron = true,
}: {
  label: React.ReactNode;
  ariaLabel: string;
  items: SupportMenuItem[];
  disabled?: boolean;
  className?: string;
  align?: 'start' | 'end';
  showChevron?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const menuId = React.useId();
  const radio = items.some(item => item.checked !== undefined);
  const opensUpward = useOpensUpward(open, buttonRef, Math.min(320, items.length * 34 + 12));

  React.useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    const entries = Array.from(
      rootRef.current?.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]:not(:disabled)') ?? [],
    );
    (entries.find(entry => entry.getAttribute('aria-checked') === 'true') ?? entries[0])?.focus();
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [open]);

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  };
  const onMenuKey = (event: React.KeyboardEvent) => {
    const entries = Array.from(
      rootRef.current?.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]:not(:disabled)') ?? [],
    );
    const index = entries.indexOf(document.activeElement as HTMLButtonElement);
    const move = (next: number) => {
      event.preventDefault();
      entries[(next + entries.length) % entries.length]?.focus();
    };
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === 'Tab') close(false);
    else if (event.key === 'ArrowDown') move(index + 1);
    else if (event.key === 'ArrowUp') move(index - 1);
    else if (event.key === 'Home') move(0);
    else if (event.key === 'End') move(entries.length - 1);
  };

  return (
    <div ref={rootRef} className="support-menu">
      <button
        ref={buttonRef}
        type="button"
        className={`support-menu-trigger ${className}`}
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        disabled={disabled}
        onClick={() => setOpen(value => !value)}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        {label}
        {showChevron && !disabled && <ExpandMoreOutlinedIcon className="support-menu-chevron" aria-hidden="true" />}
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          tabIndex={-1}
          aria-label={ariaLabel}
          className="support-menu-list"
          data-align={align}
          data-placement={opensUpward ? 'top' : 'bottom'}
          onKeyDown={onMenuKey}
        >
          {items.map(item => (
            <button
              key={item.key}
              type="button"
              tabIndex={-1}
              disabled={item.disabled}
              role={radio ? 'menuitemradio' : 'menuitem'}
              aria-checked={radio ? Boolean(item.checked) : undefined}
              onClick={() => {
                close();
                if (!item.checked) item.onSelect();
              }}
            >
              <span className="support-menu-item-label">{item.label}</span>
              {item.checked && <CheckOutlinedIcon className="support-menu-check" aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
