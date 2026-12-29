import React from 'react';
import { useNavigate } from 'react-router-dom';
import AddOutlinedIcon from '@/components/icons/material/AddOutlined';
import ExpandMoreOutlinedIcon from '@/components/icons/material/ExpandMoreOutlined';

/** `onSelect` runs instead of navigating to `path` (e.g. to open a dialog in place). */
export type DashboardCreateAction = { label: string; path: string; icon: React.ReactNode; onSelect?: () => void };

/** Header menu that holds the page's create/open shortcuts (menu button pattern, keyboard operable). */
export function DashboardCreateMenu({ label, actions }: { label: string; actions: DashboardCreateAction[] }) {
  const navigate = useNavigate();
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const itemRefs = React.useRef<Array<HTMLButtonElement | null>>([]);
  const menuId = React.useId();

  React.useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    itemRefs.current[0]?.focus();
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [open]);

  if (!actions.length) return null;
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  };
  const onMenuKey = (event: React.KeyboardEvent) => {
    const items = itemRefs.current.filter(Boolean) as HTMLButtonElement[];
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'Tab') close(false);
    else if (event.key === 'ArrowDown') {
      event.preventDefault();
      items[(index + 1) % items.length]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      items[(index - 1 + items.length) % items.length]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  };

  return (
    <div ref={rootRef} className="dashboard-create-menu">
      <button
        ref={buttonRef}
        type="button"
        className="dashboard-create-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen(value => !value)}
        onKeyDown={event => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <AddOutlinedIcon className="text-[16px]" aria-hidden="true" />
        {label}
        <ExpandMoreOutlinedIcon className="text-[16px]" aria-hidden="true" />
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          tabIndex={-1}
          aria-label={label}
          className="dashboard-create-list"
          onKeyDown={onMenuKey}
        >
          {actions.map((action, index) => (
            <button
              key={action.path}
              ref={node => {
                itemRefs.current[index] = node;
              }}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                setOpen(false);
                if (action.onSelect) action.onSelect();
                else navigate(action.path);
              }}
            >
              <span aria-hidden="true">{action.icon}</span>
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
