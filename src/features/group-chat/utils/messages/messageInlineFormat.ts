/**
 * Light inline formatting written by the composer's format bar: **bold**, _italic_, ~~strike~~ and
 * `code`. One level only (no nesting), and markers must hug the text, so "2 * 3 * 4" or snake_case
 * words stay as they are.
 */
export type InlineFormatSegment = {
  text: string;
  format: 'plain' | 'bold' | 'italic' | 'strike' | 'code';
};

// Links come first and stay untouched, so underscores inside a URL never turn into italics.
const FORMAT_PATTERN =
  /(https?:\/\/\S+)|`([^`\n]+)`|\*\*(?=\S)([^*\n]*?\S)\*\*|~~(?=\S)([^~\n]*?\S)~~|(?<![\w_])_(?=\S)([^_\n]*?\S)_(?![\w_])/g;

export function splitInlineFormatting(text: string): InlineFormatSegment[] {
  const segments: InlineFormatSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(FORMAT_PATTERN)) {
    const start = match.index ?? 0;
    if (start > last) segments.push({ text: text.slice(last, start), format: 'plain' });
    const [, url, code, bold, strike, italic] = match;
    if (url !== undefined) segments.push({ text: url, format: 'plain' });
    else if (code !== undefined) segments.push({ text: code, format: 'code' });
    else if (bold !== undefined) segments.push({ text: bold, format: 'bold' });
    else if (strike !== undefined) segments.push({ text: strike, format: 'strike' });
    else segments.push({ text: italic ?? '', format: 'italic' });
    last = start + match[0].length;
  }
  if (last < text.length) segments.push({ text: text.slice(last), format: 'plain' });
  return segments;
}

/** The text without formatting markers, for previews and notifications. */
export function stripInlineFormatting(text: string): string {
  return splitInlineFormatting(text)
    .map(segment => segment.text)
    .join('');
}

export type FormatWrap = { before: string; after: string; placeholder: string };

/** Wraps the selection (or a placeholder) of a textarea value; returns the new value and selection. */
export function wrapSelection(value: string, start: number, end: number, wrap: FormatWrap) {
  const selected = value.slice(start, end) || wrap.placeholder;
  const next = value.slice(0, start) + wrap.before + selected + wrap.after + value.slice(end);
  const selectionStart = start + wrap.before.length;
  return { value: next, selectionStart, selectionEnd: selectionStart + selected.length };
}
