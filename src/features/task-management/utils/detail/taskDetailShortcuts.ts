/** Single-key shortcuts inside an open task detail (as in Jira/Linear). Ignored while typing or with modifiers. */
export type TaskDetailShortcut =
  { kind: 'copyLink' } | { kind: 'copyBranch' } | { kind: 'toggleProperties' } | { kind: 'section'; index: number };

type ShortcutEvent = Pick<
  KeyboardEvent,
  'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'defaultPrevented' | 'isComposing'
> & { target: EventTarget | null };

function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== 'function') return false;
  const element = target as HTMLElement;
  if (element.isContentEditable) return true;
  return Boolean(
    element.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="textbox"]'),
  );
}

export function taskDetailShortcutFor(event: ShortcutEvent): TaskDetailShortcut | null {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return null;
  if (isEditableTarget(event.target)) return null;
  const key = event.key.toLocaleLowerCase('en');
  if (key === 'l') return { kind: 'copyLink' };
  if (key === 'b') return { kind: 'copyBranch' };
  if (key === 'p') return { kind: 'toggleProperties' };
  if (/^[1-9]$/.test(key)) return { kind: 'section', index: Number(key) - 1 };
  return null;
}
