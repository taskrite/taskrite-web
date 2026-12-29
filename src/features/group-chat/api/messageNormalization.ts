import type { ChatMessage, RawChatMessage } from '../types';
import { field, list, text } from '@/lib/api/payload';

export type SignalRReactionUpdate = {
  messageId: string;
  emoji: string;
  username: string;
  action: 'add' | 'remove';
};

type NormalizeChatMessageOptions = {
  resolveAvatarUrl?: (raw: RawChatMessage) => string | undefined;
};

export function normalizeChatMessage(
  raw: RawChatMessage | ChatMessage | null | undefined,
  options: NormalizeChatMessageOptions = {},
): ChatMessage {
  const source = (raw || {}) as RawChatMessage;
  const rawId = source.id ?? source.Id ?? '';
  const rawGroupId = source.groupId ?? source.GroupId ?? 0;
  const rawClientMessageId = source.clientMessageId ?? source.ClientMessageId;
  const rawUserId = source.userId ?? source.UserId;
  const rawUsername = source.username ?? source.Username ?? '';
  const rawName = source.name ?? source.Name;
  const rawSurname = source.surname ?? source.Surname;
  const rawMessage = source.message ?? source.Message ?? '';
  const rawSentAt = source.sentAt ?? source.SentAt ?? new Date().toISOString();
  const rawReplyToMessageId = source.replyToMessageId ?? source.ReplyToMessageId;
  const rawReactions = source.reactions ?? source.Reactions ?? [];

  return {
    id: String(rawId),
    groupId: Number(rawGroupId) || 0,
    clientMessageId: rawClientMessageId ? String(rawClientMessageId) : undefined,
    userId:
      rawUserId === undefined || rawUserId === null || rawUserId === '' || Number.isNaN(Number(rawUserId))
        ? undefined
        : Number(rawUserId),
    username: String(rawUsername || ''),
    name: rawName ?? undefined,
    surname: rawSurname ?? undefined,
    avatarUrl: options.resolveAvatarUrl?.(source),
    message: String(rawMessage || ''),
    sentAt: String(rawSentAt),
    isRead: Boolean(source.isRead ?? source.IsRead),
    readCount: typeof source.readCount === 'number' ? source.readCount : undefined,
    threadOnly: source.threadOnly === true ? true : undefined,
    deliveryStatus: source.deliveryStatus ?? (source.isTemp ? 'sending' : 'sent'),
    replyToMessageId:
      rawReplyToMessageId === undefined || rawReplyToMessageId === null || rawReplyToMessageId === ''
        ? undefined
        : Number(rawReplyToMessageId),
    replyToMessage: source.replyToMessage ?? source.ReplyToMessage ?? undefined,
    editedAt: source.editedAt ?? source.EditedAt ?? undefined,
    deletedAt: source.deletedAt ?? source.DeletedAt ?? undefined,
    replyToUsername: source.replyToUsername ?? source.ReplyToUsername ?? undefined,
    replyToName: source.replyToName ?? source.ReplyToName ?? undefined,
    replyToSurname: source.replyToSurname ?? source.ReplyToSurname ?? undefined,
    replyToAvatarUrl:
      source.replyToAvatarUrl ??
      source.ReplyToAvatarUrl ??
      source.replyToProfileImageUrl ??
      source.ProfileImageUrl ??
      source.ReplyToProfileImageUrl ??
      undefined,
    reactions: Array.isArray(rawReactions)
      ? rawReactions.map((reaction: unknown) => ({
          emoji: text(reaction, ['emoji', 'Emoji']),
          count: Number(field(reaction, 'count', 'Count') ?? 0),
          users: list(reaction, 'users', 'Users').map(item => String(item)),
          hasReacted: Boolean(field(reaction, 'hasReacted', 'HasReacted')),
        }))
      : [],
  };
}

export function normalizeSignalRReaction(raw: unknown): SignalRReactionUpdate {
  return {
    messageId: text(raw, ['messageId', 'MessageId']),
    emoji: text(raw, ['emoji', 'Emoji']),
    username: text(raw, ['username', 'Username']),
    action: text(raw, ['action', 'Action']).toLowerCase() as 'add' | 'remove',
  };
}
