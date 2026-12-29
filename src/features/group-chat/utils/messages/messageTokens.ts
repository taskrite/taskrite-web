import { productIdForKey } from '@/lib/format/productKeys';

// Inline tokens inside one chat text line: @mentions, task keys of the user's products (AM-12, MOB-3)
// and web links. Everything else stays plain text. Task keys are only recognised when the prefix is a
// known product key, so ordinary text such as "COVID-19" or "ISO-9001" is never turned into a link.
export type ChatInlineToken =
  | { type: 'text'; text: string }
  | { type: 'mention'; text: string; username: string }
  | { type: 'task'; text: string; key: string; id: number; productId: number }
  | { type: 'url'; text: string; href: string };

const TOKEN_PATTERN = /(https?:\/\/[^\s<>"']+)|@(\w+)|\b([A-Za-z][A-Za-z0-9]{1,9})-(\d{1,10})\b/g;
const TRAILING_PUNCTUATION = /[.,;:!?)\]}'"]+$/;

export function tokenizeChatInline(text: string, options: { tasks?: boolean } = {}): ChatInlineToken[] {
  const allowTasks = options.tasks ?? true;
  const tokens: ChatInlineToken[] = [];
  let last = 0;
  const pushText = (value: string) => {
    if (!value) return;
    const previous = tokens[tokens.length - 1];
    if (previous?.type === 'text') previous.text += value;
    else tokens.push({ type: 'text', text: value });
  };

  for (const match of text.matchAll(TOKEN_PATTERN)) {
    const start = match.index ?? 0;
    let token: ChatInlineToken | null = null;
    let consumed = match[0];
    if (match[1]) {
      const trailing = match[1].match(TRAILING_PUNCTUATION)?.[0] ?? '';
      consumed = match[1].slice(0, match[1].length - trailing.length);
      try {
        const url = new URL(consumed);
        if (url.protocol === 'http:' || url.protocol === 'https:')
          token = { type: 'url', text: consumed, href: url.href };
      } catch {
        token = null;
      }
    } else if (match[2]) {
      // "@name" only counts as a mention at a word boundary, so e-mail addresses (mert@example.test) stay text.
      const before = start > 0 ? text[start - 1] : '';
      if (!/[\w.]/.test(before)) token = { type: 'mention', text: match[0], username: match[2] };
    } else if (allowTasks && match[3]) {
      const productId = productIdForKey(match[3]);
      const id = Number(match[4]);
      if (productId != null && Number.isSafeInteger(id) && id > 0) {
        token = { type: 'task', text: match[0], key: `${match[3].toUpperCase()}-${id}`, id, productId };
      }
    }
    if (!token) continue;
    pushText(text.slice(last, start));
    tokens.push(token);
    last = start + consumed.length;
  }
  pushText(text.slice(last));
  return tokens;
}
