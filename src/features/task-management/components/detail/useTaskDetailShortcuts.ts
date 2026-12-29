import React from 'react';
import { taskDetailShortcutFor } from '../../utils/detail/taskDetailShortcuts';

type ShortcutTargets<Tab extends { id: string }> = {
  tabs: Tab[];
  selectTab: (tab: Tab) => void;
  copyBranchName: () => Promise<void>;
  /** Shortcuts without a target are left to the browser. */
  onCopyTaskLink?: () => void;
  onToggleProperties?: () => void;
};

/** Keyboard shortcuts of the task detail; they work anywhere on the page while no other dialog is on top. */
export function useTaskDetailShortcuts<Tab extends { id: string }>({
  dialogRef,
  ...targets
}: ShortcutTargets<Tab> & { dialogRef: React.RefObject<HTMLElement | null> }) {
  const latest = React.useRef(targets);
  latest.current = targets;
  React.useEffect(() => {
    /** Runs the shortcut; false when it has nothing to act on. */
    const run = (shortcut: NonNullable<ReturnType<typeof taskDetailShortcutFor>>): boolean => {
      const { tabs, selectTab, copyBranchName, onCopyTaskLink, onToggleProperties } = latest.current;
      switch (shortcut.kind) {
        case 'copyLink':
          onCopyTaskLink?.();
          return Boolean(onCopyTaskLink);
        case 'copyBranch':
          void copyBranchName();
          return true;
        case 'toggleProperties':
          onToggleProperties?.();
          return Boolean(onToggleProperties);
        default: {
          const tab = tabs[shortcut.index];
          if (!tab) return false;
          selectTab(tab);
          document.getElementById(`task-tab-${tab.id}`)?.focus();
          return true;
        }
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      // Another dialog over the detail (confirm, picker, editor) owns the keyboard.
      const topModal = Array.from(document.querySelectorAll<HTMLElement>('[aria-modal="true"]')).pop();
      if (topModal && topModal !== dialogRef.current) return;
      const shortcut = taskDetailShortcutFor(event);
      if (shortcut && run(shortcut)) event.preventDefault();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [dialogRef]);
}
