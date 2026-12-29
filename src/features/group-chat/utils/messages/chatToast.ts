import type { ChatGroup, ChatMessage } from '../../types';
import { formatLastMessagePreview, parseEmbedMessage } from './messageFormatting';

const MAX_PARSED_LENGTH = 32000;
const MAX_PREVIEW_LENGTH = 180;

const genericPreview = (locale: string) => (locale === 'tr' ? 'Bir mesaj gönderdi' : 'Sent a message');

/** One short line of plain text. It is rendered only as text by React, never as HTML or an attachment URL. */
export function chatToastPreview(message: string, locale: string): string {
  const text = message.slice(0, MAX_PARSED_LENGTH);
  try {
    if (parseEmbedMessage(text)) return formatLastMessagePreview(text, locale);
  } catch {
    return genericPreview(locale);
  }
  // Unknown embeds must not expose their serialized metadata in the popup.
  if (text.trimStart().startsWith('{')) return genericPreview(locale);
  const compact = text.replace(/\s+/g, ' ').trim();
  return compact.slice(0, MAX_PREVIEW_LENGTH) + (compact.length > MAX_PREVIEW_LENGTH ? '…' : '');
}

const isPositiveInteger = (value: number) => Number.isSafeInteger(value) && value > 0;

/** Saved messages of other people that are not read yet; system notices raise no toast. */
export function deservesToast(message: ChatMessage, me: { userId: number; username: string }): boolean {
  if (!isPositiveInteger(Number(message.id)) || !isPositiveInteger(message.groupId)) return false;
  if (message.userId === me.userId || message.username.toLowerCase() === me.username.toLowerCase()) return false;
  return !message.isRead && parseEmbedMessage(message.message)?.type !== 'group_activity';
}

function mentions(text: string, username: string): boolean {
  const escaped = username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`@${escaped}\\b`, 'i').test(text);
}

/** A muted conversation raises no toast, except when the message mentions the user. */
export const isSilenced = (conversation: ChatGroup, message: ChatMessage, username: string) =>
  conversation.isMuted === true && !mentions(message.message, username);

export type ToastGroup = { name: string; photoUrl?: string };

/** The group shown on the toast, from the authorized conversation list and not from the message sender. */
export function toastGroupOf(conversation: ChatGroup): ToastGroup | undefined {
  if (conversation.isGroup !== true) return undefined;
  const { name, photoUrl } = conversation;
  return {
    name: typeof name === 'string' && name.trim() ? name : '',
    photoUrl: typeof photoUrl === 'string' ? photoUrl : undefined,
  };
}
