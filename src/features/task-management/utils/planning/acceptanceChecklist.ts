/**
 * Acceptance criteria written as a Markdown list become a checklist: "- [ ] works offline" is open,
 * "- [x] works offline" is met, and a plain "- works offline" counts as open until someone ticks it.
 * Other lines (headings, notes) stay as text. The criteria remain plain text, so nothing changes on the server.
 */
const ITEM = /^(\s*)([-*+]|\d+[.)])\s+(?:\[( |x|X)\]\s*)?(.*)$/;

export type CriteriaLine =
  { kind: 'item'; line: number; checked: boolean; text: string } | { kind: 'text'; line: number; text: string };

export type ParsedCriteria = { lines: CriteriaLine[]; total: number; done: number };

export function parseCriteria(text: string | null | undefined): ParsedCriteria {
  const lines: CriteriaLine[] = [];
  let total = 0,
    done = 0;
  (text ?? '').split(/\r?\n/).forEach((raw, line) => {
    const match = ITEM.exec(raw);
    if (match && match[4].trim()) {
      const checked = match[3] === 'x' || match[3] === 'X';
      total++;
      if (checked) done++;
      lines.push({ kind: 'item', line, checked, text: match[4].trim() });
    } else if (raw.trim()) {
      lines.push({ kind: 'text', line, text: raw.trim() });
    }
  });
  return { lines, total, done };
}

/** The criteria with one item ticked or unticked; every other line is kept exactly as written. */
export function toggleCriterion(text: string, line: number, checked: boolean): string {
  const rows = text.split(/\r?\n/);
  const match = ITEM.exec(rows[line] ?? '');
  if (!match) return text;
  rows[line] = `${match[1]}${match[2]} [${checked ? 'x' : ' '}] ${match[4].trim()}`;
  return rows.join('\n');
}

/** How many criteria are still open (for the Definition of Done check). */
export function openCriteriaCount(text: string | null | undefined): number {
  const { total, done } = parseCriteria(text);
  return total - done;
}
