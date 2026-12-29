/** Browser navigation accepts HTTP(S) and ordinary relative URLs, never executable/data schemes. */
export function safeHttpUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const text = value.trim();
  try {
    const url = new URL(text, 'https://taskrite.invalid');
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return undefined;
    return text;
  } catch {
    return undefined;
  }
}
