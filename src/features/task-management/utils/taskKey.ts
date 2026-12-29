import { hasProductKey, productKeyFor } from '@/lib/format/productKeys';

// One visible identifier for tasks everywhere (board, list, backlog, detail, chat, tickets):
// "<PRODUCT KEY>-<task id>", e.g. MOB-12, in the same shape as support tickets (SUP-12).
// Without a product id the current product's key is used.

export function taskKey(id: number | string, productId?: number | string | null): string {
  return `${productKeyFor(productId)}-${id}`;
}

/** Full-page address of a task: /crm/task/MOB-12. */
export function taskHref(id: number | string, productId?: number | string | null): string {
  // A product whose key is not known here (list not loaded, or not one of the user's products) keeps the
  // id-based address; it redirects to /crm/task/KEY-n as soon as the product is available.
  if (productId != null && productId !== '' && !hasProductKey(productId))
    return `/crm/products/${productId}/tasks/${id}`;
  return `/crm/task/${taskKey(id, productId)}`;
}

export type ParsedTaskKey = { prefix: string | null; id: number };

/** Parses "MOB-12", "mob-12", "#12" or "12"; null when it is not a task reference. */
export function parseTaskKeyParts(value: string): ParsedTaskKey | null {
  const match = value.trim().match(/^(?:([a-z][a-z0-9]{0,9})-|#)?(\d{1,10})$/i);
  if (!match) return null;
  const id = Number(match[2]);
  return Number.isSafeInteger(id) && id > 0 ? { prefix: match[1] ? match[1].toUpperCase() : null, id } : null;
}

/** Task id from a typed key or number (search boxes); the prefix is not checked. */
export function parseTaskKey(value: string): number | null {
  return parseTaskKeyParts(value)?.id ?? null;
}
