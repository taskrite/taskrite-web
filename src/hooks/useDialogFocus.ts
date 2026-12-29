import { useEffect, useRef, type RefObject } from 'react';

const dialogs: symbol[] = [];

export function useDialogFocus(
  open: boolean,
  ref: RefObject<HTMLElement | null>,
  onClose: () => void,
  isolateBackground?: () => void | (() => void),
) {
  const latestClose = useRef(onClose);
  latestClose.current = onClose;
  useEffect(() => {
    if (!open || !ref.current) return;
    const identity = Symbol('dialog');
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = ref.current;
    dialogs.push(identity);
    // Capture the opener before inert can blur it; release inert before restoring focus.
    const restoreBackground = isolateBackground?.();
    const elements = () =>
      Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])',
        ),
      ).filter(
        element =>
          !element.matches(':disabled') && !element.hidden && !element.closest('[hidden],[aria-hidden="true"]'),
      );
    // Keep an autoFocus field the dialog already focused; otherwise start at its first control.
    if (!root.contains(document.activeElement)) (elements()[0] ?? root).focus();
    const keydown = (event: KeyboardEvent) => {
      if (document.querySelector('[data-taskrite-app-dialog]')) return;
      if (document.body.hasAttribute('data-taskrite-auth-checking')) return;
      if (dialogs[dialogs.length - 1] !== identity || event.defaultPrevented) return;
      // Calendars render in a portal outside the dialog: Esc closes the open popover, not the whole dialog.
      if (
        event.key === 'Escape' &&
        (root.querySelector('[data-dialog-popover]') || document.querySelector('[data-dialog-popover]'))
      )
        return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        latestClose.current();
      } else if (event.key === 'Tab') {
        const list = elements();
        const first = list[0] ?? root,
          last = list[list.length - 1] ?? root;
        if (
          list.length === 0 ||
          !root.contains(document.activeElement) ||
          (event.shiftKey && document.activeElement === first)
        ) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    const focusin = (event: FocusEvent) => {
      if (document.querySelector('[data-taskrite-app-dialog]')) return;
      if (document.body.hasAttribute('data-taskrite-auth-checking')) return;
      if (dialogs[dialogs.length - 1] === identity && !root.contains(event.target as Node))
        (elements()[0] ?? root).focus();
    };
    document.addEventListener('keydown', keydown, true);
    document.addEventListener('focusin', focusin);
    return () => {
      document.removeEventListener('keydown', keydown, true);
      document.removeEventListener('focusin', focusin);
      const index = dialogs.indexOf(identity);
      if (index !== -1) dialogs.splice(index, 1);
      restoreBackground?.();
      if (previous?.isConnected) previous.focus();
    };
  }, [open, ref, isolateBackground]);
}
