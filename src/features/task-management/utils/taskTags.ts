/**
 * Task tags arrive in several shapes: a string array (normalized tasks), a JSON array string as stored in the
 * database (e.g. '["qa","test"]'), or a legacy comma-separated string. Every view must show the same list.
 */
export function normalizeTaskTags(raw: unknown): string[] {
  let values: unknown[] = [];
  if (Array.isArray(raw)) {
    values = raw;
  } else if (typeof raw === 'string') {
    const text = raw.trim();
    if (!text) return [];
    if (text.startsWith('[')) {
      try {
        const parsed: unknown = JSON.parse(text);
        if (Array.isArray(parsed)) values = parsed;
      } catch {
        values = text.replace(/^\[|\]$/g, '').split(',');
      }
    } else {
      values = text.split(',');
    }
  }
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const value of values) {
    if (typeof value !== 'string' && typeof value !== 'number') continue;
    const tag = String(value)
      .trim()
      .replace(/^["']|["']$/g, '')
      .trim();
    const key = tag.toLocaleLowerCase();
    if (!tag || seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
  }
  return tags;
}
