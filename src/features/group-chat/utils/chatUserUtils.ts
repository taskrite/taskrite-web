import type { ChatMessage, ChatUserSummary } from '../types';

type CurrentUserLike = {
  userId?: number | string | null;
  username?: string | null;
  name?: string | null;
};

type RawChatUserLike = {
  id?: number | string | null;
  Id?: number | string | null;
  userId?: number | string | null;
  UserId?: number | string | null;
  username?: string | null;
  Username?: string | null;
  name?: string | null;
  Name?: string | null;
  surname?: string | null;
  Surname?: string | null;
};

export function normalizeCompareText(value: unknown): string {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function normalizeCompareUser(value: unknown): string {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function createClientMessageId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return `client-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function buildChatDisplayName(name?: string | null, surname?: string | null, fallback?: string): string {
  const full = [name, surname].filter(Boolean).join(' ').trim();
  return full || fallback || '';
}

/** The name shown for a person: first and last name, or the username when neither is known. */
export function displayNameOf(person: { name?: string | null; surname?: string | null; username: string }): string {
  return buildChatDisplayName(person.name, person.surname, person.username);
}

export function normalizeChatUser(
  raw: RawChatUserLike,
  resolveAvatarUrl: (raw: unknown) => string | undefined,
): ChatUserSummary {
  const id = Number(raw?.id ?? raw?.Id ?? raw?.userId ?? raw?.UserId ?? 0);
  return {
    id,
    userId: Number(raw?.userId ?? raw?.UserId ?? id),
    username: String(raw?.username ?? raw?.Username ?? ''),
    name: raw?.name ?? raw?.Name ?? undefined,
    surname: raw?.surname ?? raw?.Surname ?? undefined,
    avatarUrl: resolveAvatarUrl(raw),
  };
}

export function isMessageFromCurrentUser(
  message: Partial<ChatMessage> | null | undefined,
  currentUser: CurrentUserLike | null | undefined,
): boolean {
  try {
    const currentUserId = currentUser?.userId;
    const rawMessageUserId = (message as { userId?: number | string | null } | null | undefined)?.userId;
    const messageUserId =
      rawMessageUserId === undefined || rawMessageUserId === null || rawMessageUserId === ''
        ? null
        : Number(rawMessageUserId);
    if (messageUserId !== null && currentUserId) {
      return Number(messageUserId) === Number(currentUserId);
    }

    const messageUsername = normalizeCompareUser(message?.username);
    const sessionUsername = normalizeCompareUser(currentUser?.username);
    if (messageUsername && sessionUsername && messageUsername === sessionUsername) return true;

    const sessionName = normalizeCompareUser(currentUser?.name);
    if (messageUsername && sessionName && messageUsername === sessionName) return true;

    return false;
  } catch {
    return false;
  }
}

export function areMessagesFromSameSender(
  first: Partial<ChatMessage> | null | undefined,
  second: Partial<ChatMessage> | null | undefined,
  currentUser: CurrentUserLike | null | undefined,
): boolean {
  try {
    if (!first || !second) return false;
    if (first.userId && second.userId) return Number(first.userId) === Number(second.userId);
    if (isMessageFromCurrentUser(first, currentUser) && isMessageFromCurrentUser(second, currentUser)) return true;
    if (first.username && second.username)
      return normalizeCompareUser(first.username) === normalizeCompareUser(second.username);

    return (
      normalizeCompareUser(buildChatDisplayName(first.name, first.surname, first.username)) ===
      normalizeCompareUser(buildChatDisplayName(second.name, second.surname, second.username))
    );
  } catch {
    return false;
  }
}
