import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import type { ChatMessage } from '../../types';

export type MessageComparison = {
  areSameSender: (left: ChatMessage, right: ChatMessage) => boolean;
  normalizeCompareText: (value: unknown) => string;
  normalizeCompareUser?: (value: unknown) => string;
};

// How far apart two copies of one message may be when only their text can tell that they belong together.
const DUPLICATE_WINDOW_MS = 15_000;
const SAVED_COPY_WINDOW_MS = 30_000;
const OPTIMISTIC_COPY_WINDOW_MS = 120_000;

/** Milliseconds of `sentAt`; 0 when the message has none. */
const sentTime = ({ sentAt }: Partial<ChatMessage>) => (sentAt ? parseBusinessTimestamp(sentAt).getTime() : 0);

function sentWithin(left: ChatMessage, right: ChatMessage, windowMs: number): boolean {
  const leftTime = sentTime(left);
  const rightTime = sentTime(right);
  return Boolean(leftTime && rightTime && Math.abs(leftTime - rightTime) < windowMs);
}

const repliesToSameMessage = (left: ChatMessage, right: ChatMessage) =>
  (left.replyToMessageId ?? null) === (right.replyToMessageId ?? null);

export function isCanonicalChatMessageId(value: unknown): boolean {
  if (value === undefined || value === null || value === '') return false;
  const normalized = String(value).trim();
  if (!/^\d+$/.test(normalized)) return false;
  const numericValue = Number(normalized);
  return Number.isInteger(numericValue) && numericValue > 0;
}

export function mergeMessagesAscending(existing: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byId = new Map<string, ChatMessage>();

  existing.forEach(message => {
    byId.set(String(message.id), message);
  });

  incoming.forEach(message => {
    byId.set(String(message.id), message);
  });

  return sortMessagesAscending(Array.from(byId.values()));
}

type PositionIndex = Map<string, Set<number>>;

/** Where the messages of one conversation sit in the result, by everything they can be matched on. */
type MessageBucket = {
  ids: PositionIndex;
  keys: PositionIndex;
  /** Messages without a client id; they can only be matched by their text. */
  legacy: Set<number>;
  legacyTemporary: Set<number>;
};

function addPosition(index: PositionIndex, key: string, position: number) {
  const positions = index.get(key);
  if (positions) positions.add(position);
  else index.set(key, new Set([position]));
}

function removePosition(index: PositionIndex, key: string, position: number) {
  const positions = index.get(key);
  if (!positions) return;
  positions.delete(position);
  if (!positions.size) index.delete(key);
}

function addToBucket(bucket: MessageBucket, message: ChatMessage, position: number) {
  addPosition(bucket.ids, String(message.id), position);
  if (message.clientMessageId) {
    addPosition(bucket.keys, message.clientMessageId, position);
    return;
  }
  bucket.legacy.add(position);
  if (!isCanonicalChatMessageId(message.id)) bucket.legacyTemporary.add(position);
}

function removeFromBucket(bucket: MessageBucket, message: ChatMessage, position: number) {
  removePosition(bucket.ids, String(message.id), position);
  if (message.clientMessageId) {
    removePosition(bucket.keys, message.clientMessageId, position);
    return;
  }
  bucket.legacy.delete(position);
  if (!isCanonicalChatMessageId(message.id)) bucket.legacyTemporary.delete(position);
}

function legacyMessageMatch(existing: ChatMessage, candidate: ChatMessage, comparison: MessageComparison) {
  try {
    const existingText = comparison.normalizeCompareText(existing.message);
    if (!existingText || existingText !== comparison.normalizeCompareText(candidate.message)) return false;
    return repliesToSameMessage(existing, candidate) && sentWithin(existing, candidate, DUPLICATE_WINDOW_MS);
  } catch {
    return false;
  }
}

/** The earliest slot that already holds this message; Infinity when there is none. */
function findDuplicatePosition(
  deduped: ChatMessage[],
  bucket: MessageBucket,
  candidate: ChatMessage,
  comparison: MessageComparison,
): number {
  let first = Math.min(Infinity, ...(bucket.ids.get(String(candidate.id)) ?? []));
  const canonical = isCanonicalChatMessageId(candidate.id);
  const key = candidate.clientMessageId;
  const legacyAlternatives = canonical ? bucket.legacyTemporary : bucket.legacy;
  const alternatives = key ? bucket.keys.get(key) : legacyAlternatives;
  // The earliest matching slot wins, so a legacy match may come before an exact id.
  for (const position of alternatives ?? []) {
    if (position >= first) continue;
    const existing = deduped[position];
    if (canonical && isCanonicalChatMessageId(existing.id)) continue;
    if (!comparison.areSameSender(existing, candidate)) continue;
    if (key || legacyMessageMatch(existing, candidate, comparison)) first = position;
  }
  return first;
}

/** Keeps one copy of every message, ordered oldest first. */
export function dedupeMessages(items: ChatMessage[], comparison: MessageComparison): ChatMessage[] {
  const deduped: ChatMessage[] = [];
  const groups = new Map<number, MessageBucket>();

  for (const candidate of items) {
    let bucket = groups.get(candidate.groupId);
    if (!bucket) {
      bucket = { ids: new Map(), keys: new Map(), legacy: new Set(), legacyTemporary: new Set() };
      groups.set(candidate.groupId, bucket);
    }

    const position = findDuplicatePosition(deduped, bucket, candidate, comparison);
    if (position === Infinity) {
      addToBucket(bucket, candidate, deduped.length);
      deduped.push(candidate);
      continue;
    }

    const existing = deduped[position];
    const preferred = pickPreferredMessage(existing, candidate);
    if (String(existing.id) !== String(preferred.id) || existing.clientMessageId !== preferred.clientMessageId) {
      removeFromBucket(bucket, existing, position);
      addToBucket(bucket, preferred, position);
    }
    deduped[position] = preferred;
  }

  return sortMessagesAscending(deduped);
}

/** Whether a message still shown as "sending" is the one the server has saved as `saved`. */
function isOptimisticCopyOf(optimistic: ChatMessage, saved: ChatMessage, comparison: MessageComparison): boolean {
  if (optimistic.groupId !== saved.groupId) return false;
  if (!comparison.areSameSender(optimistic, saved)) return false;
  if (optimistic.clientMessageId || saved.clientMessageId) return optimistic.clientMessageId === saved.clientMessageId;
  return (
    comparison.normalizeCompareText(optimistic.message) === comparison.normalizeCompareText(saved.message) &&
    repliesToSameMessage(optimistic, saved) &&
    sentWithin(optimistic, saved, OPTIMISTIC_COPY_WINDOW_MS)
  );
}

/** Merges a fresh page from the server; messages still being sent stay until their saved copy is there. */
export function mergeCanonicalRefreshMessages(
  existing: ChatMessage[],
  incoming: ChatMessage[],
  comparison: MessageComparison,
  settledClientMessageId?: string,
  options?: { replacePage?: boolean },
): ChatMessage[] {
  const saved = incoming.filter(message => isCanonicalChatMessageId(message.id));
  const kept = existing.filter(message => {
    if (!message.isTemp) return !options?.replacePage;
    if (settledClientMessageId && message.clientMessageId === settledClientMessageId) return false;
    return !saved.some(savedMessage => isOptimisticCopyOf(message, savedMessage, comparison));
  });

  return dedupeMessages(mergeMessagesAscending(kept, incoming), comparison);
}

function isSamePerson(
  left: Partial<ChatMessage>,
  right: ChatMessage,
  normalizeCompareUser: MessageComparison['normalizeCompareUser'],
): boolean {
  if (left.userId !== undefined && right.userId !== undefined && Number(left.userId) === Number(right.userId))
    return true;
  if (!left.username || !right.username) return false;
  return normalizeCompareUser?.(left.username) === normalizeCompareUser?.(right.username);
}

/** The saved message that belongs to one the client only knows partly, or null. */
export function findCanonicalMessageMatch(
  sourceMessage: Partial<ChatMessage> | null | undefined,
  candidates: ChatMessage[],
  comparison: Pick<MessageComparison, 'normalizeCompareText' | 'normalizeCompareUser'>,
): ChatMessage | null {
  if (!sourceMessage) return null;

  return (
    candidates.find(candidate => {
      if (!isCanonicalChatMessageId(candidate.id)) return false;
      if (sourceMessage.groupId && candidate.groupId !== sourceMessage.groupId) return false;

      if (!isSamePerson(sourceMessage, candidate, comparison.normalizeCompareUser)) return false;
      if (sourceMessage.clientMessageId || candidate.clientMessageId) {
        return sourceMessage.clientMessageId === candidate.clientMessageId;
      }

      const sourceText = comparison.normalizeCompareText(sourceMessage.message);
      if (!sourceText || sourceText !== comparison.normalizeCompareText(candidate.message)) return false;

      const sourceTime = sentTime(sourceMessage);
      const candidateTime = sentTime(candidate);
      return !sourceTime || !candidateTime || Math.abs(sourceTime - candidateTime) < SAVED_COPY_WINDOW_MS;
    }) || null
  );
}

function pickPreferredMessage(left: ChatMessage, right: ChatMessage): ChatMessage {
  const leftCanonical = isCanonicalChatMessageId(left.id);
  const rightCanonical = isCanonicalChatMessageId(right.id);

  if (leftCanonical !== rightCanonical) {
    return rightCanonical ? preserveOptimisticIdentity(left, right) : preserveOptimisticIdentity(right, left);
  }

  if (Boolean(left.isTemp) !== Boolean(right.isTemp)) {
    return left.isTemp
      ? { ...left, ...right, clientMessageId: right.clientMessageId ?? left.clientMessageId }
      : { ...right, ...left, clientMessageId: left.clientMessageId ?? right.clientMessageId };
  }

  return sentTime(right) >= sentTime(left)
    ? preserveOptimisticIdentity(left, right)
    : preserveOptimisticIdentity(right, left);
}

function preserveOptimisticIdentity(base: ChatMessage, preferred: ChatMessage): ChatMessage {
  return {
    ...base,
    ...preferred,
    clientMessageId: preferred.clientMessageId ?? base.clientMessageId,
    userId: preferred.userId ?? base.userId,
    username: preferred.username || base.username,
    name: preferred.name ?? base.name,
    surname: preferred.surname ?? base.surname,
  };
}

function sortMessagesAscending(messages: ChatMessage[]): ChatMessage[] {
  return messages.sort((left, right) => {
    const leftId = Number(left.id);
    const rightId = Number(right.id);

    if (Number.isFinite(leftId) && Number.isFinite(rightId) && leftId !== rightId) {
      return leftId - rightId;
    }

    const leftTime = parseBusinessTimestamp(left.sentAt).getTime();
    const rightTime = parseBusinessTimestamp(right.sentAt).getTime();
    return leftTime - rightTime;
  });
}
