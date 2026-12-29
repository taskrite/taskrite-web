export type ComposerLine = {
  lineStart: number;
  lineEnd: number;
  line: string;
};

export type ComposerEdit = {
  value: string;
  caret: number;
};

export function getCurrentComposerLine(value: string, caret: number): ComposerLine {
  const lineStart = value.lastIndexOf('\n', Math.max(0, caret - 1)) + 1;
  const nextBreak = value.indexOf('\n', caret);
  const lineEnd = nextBreak === -1 ? value.length : nextBreak;
  return { lineStart, lineEnd, line: value.slice(lineStart, lineEnd) };
}

export function renumberOrderedList(value: string): string {
  let nextNumber = 1;

  return value
    .split(/\n/)
    .map(line => {
      const match = line.match(/^(\s*)\d+\.\s(.*)$/);
      if (!match) {
        nextNumber = 1;
        return line;
      }

      const [, indent, content] = match;
      const nextLine = `${indent}${nextNumber}. ${content}`;
      nextNumber += 1;
      return nextLine;
    })
    .join('\n');
}

export function exitListOnEmptyItem(
  value: string,
  lineStart: number,
  lineEnd: number,
  line: string,
): ComposerEdit | null {
  const emptyBullet = line.match(/^(\s*)[-*]\s*$/);
  const emptyNumbered = line.match(/^(\s*)\d+\.\s*$/);
  if (!emptyBullet && !emptyNumbered) return null;

  const nextValue = `${value.slice(0, lineStart)}${value.slice(lineEnd)}`;
  return { value: emptyNumbered ? renumberOrderedList(nextValue) : nextValue, caret: lineStart };
}

export function continueBulletList(value: string, caret: number): ComposerEdit | null {
  const { lineStart, lineEnd, line } = getCurrentComposerLine(value, caret);
  const exit = exitListOnEmptyItem(value, lineStart, lineEnd, line);
  if (exit) return exit;

  const match = line.match(/^(\s*)[-*]\s+\S/);
  if (!match) return null;

  const prefix = `${match[1]}- `;
  const nextValue = `${value.slice(0, caret)}\n${prefix}${value.slice(caret)}`;
  return { value: nextValue, caret: caret + prefix.length + 1 };
}

export function continueNumberedList(value: string, caret: number): ComposerEdit | null {
  const { lineStart, lineEnd, line } = getCurrentComposerLine(value, caret);
  const exit = exitListOnEmptyItem(value, lineStart, lineEnd, line);
  if (exit) return exit;

  const match = line.match(/^(\s*)(\d+)\.\s+\S/);
  if (!match) return null;

  const prefix = `${match[1]}${Number(match[2]) + 1}. `;
  const inserted = `${value.slice(0, caret)}\n${prefix}${value.slice(caret)}`;
  return { value: renumberOrderedList(inserted), caret: caret + prefix.length + 1 };
}
