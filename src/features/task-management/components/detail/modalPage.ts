import React from 'react';

const FOCUSABLE =
  'button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), select:not(:disabled), summary, [tabindex="0"]';

/** While active: the page behind does not scroll, the dialog has focus, and closing gives focus back. */
export function useModalPage(active: boolean, dialogRef: React.RefObject<HTMLElement | null>) {
  React.useEffect(() => {
    if (!active) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, [active, dialogRef]);
}

/** Keydown handler of a dialog: Tab from its last control goes to the first one, and the other way round. */
export function keepTabInside(event: React.KeyboardEvent<HTMLElement>) {
  if (event.key !== 'Tab') return;
  const dialog = event.currentTarget;
  const elements = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    element => element.getClientRects().length > 0,
  );
  const first = elements[0];
  const last = elements[elements.length - 1];
  const focused = document.activeElement;
  if (event.shiftKey && (focused === first || focused === dialog)) {
    event.preventDefault();
    last?.focus();
  } else if (!event.shiftKey && focused === last) {
    event.preventDefault();
    first?.focus();
  }
}
