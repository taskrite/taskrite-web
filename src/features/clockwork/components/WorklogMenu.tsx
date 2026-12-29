import React from 'react';
import clsx from 'clsx';
import ContentCopyIcon from '@/components/icons/material/ContentCopy';
import DeleteOutlineIcon from '@/components/icons/material/DeleteOutline';
import EditOutlinedIcon from '@/components/icons/material/EditOutlined';
import MoreHorizIcon from '@/components/icons/material/MoreHoriz';
import OpenInNewIcon from '@/components/icons/material/OpenInNew';
import PlayArrowOutlinedIcon from '@/components/icons/material/PlayArrowOutlined';
import VisibilityOutlinedIcon from '@/components/icons/material/VisibilityOutlined';
import { useI18n } from '@/context/LanguageContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { ThemeMode } from '../types';

export type WorklogActions = {
  onOpen: () => void;
  onOpenTask: () => void;
  onContinue: () => void;
  onDuplicate: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

const MENU_WIDTH = 196;
const MENU_HEIGHT = 252;
const SCREEN_MARGIN = 8;

/** Under the button, but always fully on screen. */
function menuPositionFor(trigger: HTMLElement) {
  const rect = trigger.getBoundingClientRect();
  const left = Math.min(
    Math.max(SCREEN_MARGIN, rect.right - MENU_WIDTH),
    window.innerWidth - MENU_WIDTH - SCREEN_MARGIN,
  );
  const top = Math.max(SCREEN_MARGIN, Math.min(rect.bottom + 6, window.innerHeight - MENU_HEIGHT));
  return { top, left };
}

/** Index of the item to focus, or null when the key does not move the focus. */
function nextItemIndex(key: string, index: number, count: number) {
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  if (key === 'ArrowDown') return (index + 1) % count;
  if (key === 'ArrowUp') return (index + count - 1) % count;
  return null;
}

/** Actions of one worklog. Changing it is only offered to its owner. */
export function WorklogMenu({
  theme,
  canEdit,
  hasTask,
  onOpen,
  onOpenTask,
  onContinue,
  onDuplicate,
  onEdit,
  onDelete,
}: WorklogActions & { theme: ThemeMode; canEdit: boolean; hasTask: boolean }) {
  const workspace = getWorkspaceStyles(theme);
  const { t } = useI18n();
  const [open, setOpen] = React.useState(false);
  const [position, setPosition] = React.useState<{ top: number; left: number } | null>(null);
  const container = React.useRef<HTMLDivElement | null>(null);
  const trigger = React.useRef<HTMLButtonElement | null>(null);
  const firstItem = React.useRef<HTMLButtonElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    const handlePointer = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (target && container.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', handlePointer);
    return () => document.removeEventListener('mousedown', handlePointer);
  }, [open]);

  React.useEffect(() => {
    if (open) firstItem.current?.focus();
  }, [open]);

  const closeToTrigger = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  const handleKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Tab') {
      setOpen(false);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      closeToTrigger();
      return;
    }
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
    const next = nextItemIndex(event.key, items.indexOf(document.activeElement as HTMLButtonElement), items.length);
    if (next === null) return;
    event.preventDefault();
    items[next]?.focus();
  };

  const itemClass = clsx(
    'flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium outline-none focus:bg-blue-500/10',
    workspace.hover,
    workspace.textPrimary,
  );
  const itemProps = (action: () => void) => ({
    type: 'button' as const,
    role: 'menuitem',
    className: itemClass,
    // The focus returns to the button first, so a dialog opened by the action can give it back there.
    onClick: () => {
      closeToTrigger();
      action();
    },
  });
  const divider = <div className={clsx('my-1 border-t', workspace.border)} />;

  return (
    <div className="clockwork-log-actions" ref={container}>
      <button
        type="button"
        ref={trigger}
        aria-label={t('clockwork.ui.worklogActions')}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={event => {
          setPosition(menuPositionFor(event.currentTarget));
          setOpen(value => !value);
        }}
        className={clsx(
          'inline-flex h-7 w-7 items-center justify-center rounded-md border transition focus:outline-none focus:ring-2 focus:ring-blue-500/20',
          workspace.buttonSecondary,
        )}
      >
        <MoreHorizIcon fontSize="small" />
      </button>
      {open && position ? (
        <div
          role="menu"
          tabIndex={-1}
          aria-label={t('clockwork.ui.worklogActions')}
          onKeyDown={handleKey}
          className={clsx('fixed z-50 w-48 overflow-hidden rounded-md border shadow-lg', workspace.surfaceRaised)}
          style={position}
        >
          <button ref={firstItem} {...itemProps(onOpen)}>
            <VisibilityOutlinedIcon fontSize="inherit" />
            {t('clockwork.ui.viewDetails')}
          </button>
          {hasTask ? (
            <button {...itemProps(onOpenTask)}>
              <OpenInNewIcon fontSize="inherit" />
              {t('clockwork.ui.openTask')}
            </button>
          ) : null}
          {divider}
          <button {...itemProps(onContinue)}>
            <PlayArrowOutlinedIcon fontSize="inherit" />
            {t('clockwork.ui.continueTracking')}
          </button>
          <button {...itemProps(onDuplicate)}>
            <ContentCopyIcon fontSize="inherit" />
            {t('clockwork.ui.duplicateWorklog')}
          </button>
          {canEdit ? (
            <>
              <button {...itemProps(onEdit)}>
                <EditOutlinedIcon fontSize="inherit" />
                {t('clockwork.ui.editWorklog')}
              </button>
              {divider}
              <button
                {...itemProps(onDelete)}
                className={clsx(itemClass, theme === 'dark' ? 'text-rose-300' : 'text-rose-600')}
              >
                <DeleteOutlineIcon fontSize="inherit" />
                {t('clockwork.ui.deleteWorklog')}
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
