import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import { buildChatDisplayName } from '../../utils/chatUserUtils';
import { parseEmbedMessage } from '../../utils/messages/messageFormatting';
import type { CdnFile, ChatMessage, SharedConversationTask, SharedConversationTicket } from '../../types';

const LINK_PATTERN = /https?:\/\/[^\s]+/g;
const RECENT_ACTIVITY_COUNT = 6;
const SUGGESTED_PIN_COUNT = 5;

const timeOf = (value: string | number | undefined) => parseBusinessTimestamp(value || 0).getTime();

/** Every link in the messages, repeats included. */
export const linksIn = (messages: ChatMessage[]): string[] =>
  messages.flatMap(message => message.message.match(LINK_PATTERN) ?? []);

/** One entry per link with the last message that carried it, newest first. */
export function connectedLinks(messages: ChatMessage[]) {
  const byUrl = new Map<string, { url: string; messageId: string; sentAt: string }>();
  messages.forEach(message =>
    message.message
      .match(LINK_PATTERN)
      ?.forEach(url => byUrl.set(url, { url, messageId: message.id, sentAt: message.sentAt })),
  );
  return Array.from(byUrl.values()).sort((left, right) => timeOf(right.sentAt) - timeOf(left.sentAt));
}

/** Shared tasks with the message that posted them, so the details panel can jump to it. */
export const connectedTasks = (tasks: SharedConversationTask[], messages: ChatMessage[]): SharedConversationTask[] =>
  tasks.map(task => {
    if (task.sharedMessageId != null) return task;
    const source = messages.find(message => {
      const embed = parseEmbedMessage(message.message);
      return embed?.type === 'task' && embed.task.taskId === task.taskId;
    });
    return { ...task, sharedMessageId: source && Number(source.id) };
  });

/** Shared tickets with the message that posted them. */
export const connectedTickets = (
  tickets: SharedConversationTicket[],
  messages: ChatMessage[],
): SharedConversationTicket[] =>
  tickets.map(ticket => {
    if (ticket.sharedMessageId != null) return ticket;
    const source = messages.find(message => {
      const embed = parseEmbedMessage(message.message);
      return embed?.type === 'support_ticket' && embed.ticket.id === ticket.id;
    });
    return { ...ticket, sharedMessageId: source && Number(source.id) };
  });

/** The conversation's files, newest first, with the first message that posted each. */
export function connectedFiles(files: CdnFile[], messages: ChatMessage[]) {
  const byId = new Map(
    files.map(file => [
      file.id,
      { file, messageId: undefined as string | undefined, sentAt: file.uploadDate, sharedBy: file.uploaderName },
    ]),
  );
  messages.forEach(message => {
    const embed = parseEmbedMessage(message.message);
    if (embed?.type !== 'cdn_file') return;
    // Only files the server listed are shown: a message alone does not prove access to the file.
    const item = byId.get(embed.file.id);
    if (!item || item.messageId) return;
    item.messageId = message.id;
    item.sentAt ||= message.sentAt;
    item.sharedBy ||= buildChatDisplayName(message.name, message.surname, message.username);
  });
  return Array.from(byId.values()).sort((left, right) => timeOf(right.sentAt) - timeOf(left.sentAt));
}

export const recentActivity = (messages: ChatMessage[]): ChatMessage[] =>
  messages.slice(-RECENT_ACTIVITY_COUNT).reverse();

/** Stand-in for pinned messages on servers without pins: the latest messages that carry something to look at. */
export const suggestedPins = (messages: ChatMessage[]): ChatMessage[] =>
  messages
    .filter(message => {
      const embed = parseEmbedMessage(message.message);
      if (embed) return embed.type !== 'group_activity';
      return /https?:\/\//i.test(message.message) || message.reactions?.some(reaction => reaction.count > 0);
    })
    .slice(-SUGGESTED_PIN_COUNT)
    .reverse();
