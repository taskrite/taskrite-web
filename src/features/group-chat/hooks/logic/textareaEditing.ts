/** The composer grows with its text up to this height, then scrolls. */
const MAX_HEIGHT_PX = 180;

export function fitHeight(textarea: HTMLTextAreaElement): void {
  textarea.style.height = 'auto';
  textarea.style.height = `${Math.min(MAX_HEIGHT_PX, textarea.scrollHeight)}px`;
}

export function placeCaret(textarea: HTMLTextAreaElement, start: number, end = start): void {
  textarea.focus();
  textarea.setSelectionRange(start, end);
}

export type TextInsertion = { value: string; insertedAt: number; caret: number };

/** Replaces the range with `text`; the caret goes behind it. */
export function insertText(value: string, start: number, end: number, text: string): TextInsertion {
  return { value: value.slice(0, start) + text + value.slice(end), insertedAt: start, caret: start + text.length };
}

/** The unfinished "@name" in front of the caret, or null when the caret is not in a mention. */
export function mentionBeforeCaret(value: string, caret: number): { start: number; query: string } | null {
  const textBeforeCaret = value.slice(0, caret);
  const start = textBeforeCaret.lastIndexOf('@');
  if (start === -1) return null;
  const query = textBeforeCaret.slice(start + 1);
  return query.includes(' ') ? null : { start, query };
}

/** "@" needs a space in front of it unless it starts the text or already follows one. */
export const mentionTriggerAfter = (textBefore: string): string => (textBefore && !/\s$/.test(textBefore) ? ' @' : '@');
