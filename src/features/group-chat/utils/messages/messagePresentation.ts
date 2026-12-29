import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import { parseEmbedMessage } from './messageFormatting';
import type { ChatMessage } from '../../types';

export type MessageGroupingInfo = {
  startsGroup: boolean;
  continuesGroup: boolean;
  endsGroup: boolean;
};

export type MessageGroupingOptions = {
  thresholdMs?: number;
  areSameSender: (left: ChatMessage, right: ChatMessage) => boolean;
  isSameCalendarDay: (leftTimestamp: string, rightTimestamp: string) => boolean;
};

const DEFAULT_GROUPING_THRESHOLD_MS = 5 * 60 * 1000;

function isGroupingBoundary(message: ChatMessage): boolean {
  return Boolean(message.replyToMessageId || message.replyToMessage || parseEmbedMessage(message.message));
}

function canGroupAdjacentMessages(
  previous: ChatMessage | null,
  next: ChatMessage | null,
  options: Required<MessageGroupingOptions>,
): boolean {
  if (!previous || !next) return false;
  if (previous.groupId !== next.groupId || isGroupingBoundary(previous) || isGroupingBoundary(next)) return false;
  if (!options.areSameSender(previous, next)) return false;
  if (!options.isSameCalendarDay(previous.sentAt, next.sentAt)) return false;

  const previousTime = parseBusinessTimestamp(previous.sentAt).getTime();
  const nextTime = parseBusinessTimestamp(next.sentAt).getTime();
  if (!Number.isFinite(previousTime) || !Number.isFinite(nextTime)) return false;

  return Math.abs(nextTime - previousTime) <= options.thresholdMs;
}

export function getMessageGroupingInfo(
  previous: ChatMessage | null,
  message: ChatMessage,
  next: ChatMessage | null,
  options: MessageGroupingOptions,
): MessageGroupingInfo {
  const normalizedOptions: Required<MessageGroupingOptions> = {
    thresholdMs: options.thresholdMs ?? DEFAULT_GROUPING_THRESHOLD_MS,
    areSameSender: options.areSameSender,
    isSameCalendarDay: options.isSameCalendarDay,
  };
  const continuesGroup = canGroupAdjacentMessages(previous, message, normalizedOptions);
  const hasNextInGroup = canGroupAdjacentMessages(message, next, normalizedOptions);

  return {
    startsGroup: !continuesGroup,
    continuesGroup,
    endsGroup: !hasNextInGroup,
  };
}

export function findLoadedMessageSearchResults(messages: ChatMessage[], query: string): ChatMessage[] {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return [];

  return messages.filter(message => {
    if (parseEmbedMessage(message.message)) return false;
    return message.message.toLowerCase().includes(normalizedQuery);
  });
}
