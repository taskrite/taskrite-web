const PAGE_SIZE = 10;

/** Above this many people a table starts grouped by role, so a manager reads role totals first. */
export const GROUP_THRESHOLD = 10;

/** The rows of one page. A page past the end (after filtering) falls back to the last one. */
export function tablePage<Row>(rows: Row[], requestedPage: number) {
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(requestedPage, pageCount - 1);
  const start = page * PAGE_SIZE;
  return {
    page,
    pageCount,
    rows: rows.slice(start, start + PAGE_SIZE),
    /** Position of the first and last row, for "11–20 of 34". */
    from: rows.length ? start + 1 : 0,
    to: Math.min(rows.length, start + PAGE_SIZE),
  };
}

/** Rows per group, the groups sorted by name. Rows keep their order. */
export function groupRows<Row>(rows: Row[], nameOf: (row: Row) => string, locale?: string): Array<[string, Row[]]> {
  const groups = new Map<string, Row[]>();
  rows.forEach(row => {
    const name = nameOf(row);
    const group = groups.get(name);
    if (group) group.push(row);
    else groups.set(name, [row]);
  });
  return Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0], locale));
}
