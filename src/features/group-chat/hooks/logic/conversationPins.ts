import { errorStatus } from '@/lib/api/errorShape';
import type { ChatGroup } from '../../types';

export const MAX_PINNED_CONVERSATIONS = 7;

// Statuses that say "not here" or "not now" rather than "you may not".
const UNAVAILABLE_STATUSES = [404, 405, 408, 429];

/** True when the server answered and turned the pin down, as opposed to not being able to store it. */
export function isPinRefused(error: unknown): boolean {
  const status = errorStatus(error);
  return status !== undefined && status >= 400 && status < 500 && !UNAVAILABLE_STATUSES.includes(status);
}

type LocalPin = { conversationId: number; pinOrder: number };

/** Pins are also kept on this device, for servers (or moments) that cannot store them. */
export const localPinsStorageKey = (productId: number | undefined, username: string): string | null =>
  productId && username ? `taskrite-chat-pins:${productId}:${username}` : null;

export function readLocalPins(storageKey: string | null): ChatGroup[] {
  if (!storageKey) return [];
  try {
    const pins = JSON.parse(window.localStorage.getItem(storageKey) || '[]') as LocalPin[];
    return pins.map(pin => ({ id: pin.conversationId, isPinned: true, pinOrder: pin.pinOrder }) as ChatGroup);
  } catch {
    return [];
  }
}

export function writeLocalPins(storageKey: string | null, groups: ChatGroup[]): void {
  if (!storageKey) return;
  const pins: LocalPin[] = groups
    .filter(group => group.isPinned)
    .sort((left, right) => (left.pinOrder ?? 0) - (right.pinOrder ?? 0))
    .map((group, index) => ({ conversationId: group.id, pinOrder: group.pinOrder ?? index + 1 }));
  window.localStorage.setItem(storageKey, JSON.stringify(pins));
}

/** The order a newly pinned conversation gets: after the ones already pinned. */
export const nextPinOrder = (groups: ChatGroup[]): number =>
  groups.filter(group => group.isPinned).reduce((highest, group) => Math.max(highest, group.pinOrder ?? 0), 0) + 1;
