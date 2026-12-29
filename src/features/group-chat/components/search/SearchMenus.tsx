import React from 'react';
import clsx from 'clsx';
import CloseRounded from '@/components/icons/material/CloseRounded';
import { useCloseOnOutsideClick } from '../useCloseOnOutsideClick';

const Caret = () => (
  <span aria-hidden="true" className="chat-search-caret">
    ▾
  </span>
);

export function MenuOption({
  checked,
  onSelect,
  children,
}: {
  checked: boolean;
  onSelect: () => void;
  children: React.ReactNode;
}) {
  return (
    <button type="button" role="menuitemradio" aria-checked={checked} onClick={onSelect}>
      {children}
    </button>
  );
}

/** The scope button in front of the query: opens a menu only when there is a choice. */
export function ScopeMenu({
  label,
  disabled,
  children,
}: {
  label: string;
  disabled: boolean;
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const root = React.useRef<HTMLDivElement>(null);
  const close = React.useCallback(() => setOpen(false), []);
  useCloseOnOutsideClick(open, root, close);
  return (
    <div ref={root} className="relative">
      <button
        type="button"
        className="chat-search-scope"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen(value => !value)}
      >
        {label}
        {!disabled && <Caret />}
      </button>
      {open && (
        <div role="menu" className="chat-search-menu">
          {children(close)}
        </div>
      )}
    </div>
  );
}

/** One filter button with its own small menu; an active filter turns blue and gets a ✕. */
export function FilterMenu({
  label,
  active,
  clearLabel,
  onClear,
  children,
}: {
  label: string;
  active: boolean;
  clearLabel: string;
  onClear?: () => void;
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const root = React.useRef<HTMLDivElement>(null);
  const close = React.useCallback(() => setOpen(false), []);
  useCloseOnOutsideClick(open, root, close);
  return (
    <div
      ref={root}
      className="relative"
      onKeyDown={event => {
        if (event.key === 'Escape' && open) {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}
    >
      <span className={clsx('chat-search-filter', active && 'is-active')}>
        <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(value => !value)}>
          {label}
          {!active && <Caret />}
        </button>
        {active && onClear && (
          <button
            type="button"
            className="chat-search-filter-clear"
            aria-label={clearLabel}
            title={clearLabel}
            onClick={onClear}
          >
            <CloseRounded fontSize="inherit" />
          </button>
        )}
      </span>
      {open && (
        <div role="menu" className="chat-search-menu">
          {children(close)}
        </div>
      )}
    </div>
  );
}

export function FilterToggle({
  label,
  pressed,
  onChange,
}: {
  label: string;
  pressed: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={clsx('chat-search-filter chat-search-toggle', pressed && 'is-active')}
      onClick={() => onChange(!pressed)}
    >
      {label}
    </button>
  );
}
