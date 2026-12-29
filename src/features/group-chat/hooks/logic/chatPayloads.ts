import { getProfileImageValue } from '@/lib/images/profileImageUrl';
import { normalizeChatMessage } from '../../api/messageNormalization';
import { normalizeChatUser } from '../../utils/chatUserUtils';
import type { ChatMessage, ChatUserSummary, RawChatMessage } from '../../types';

/** A message as the page keeps it, whatever casing the API or the hub used. */
export const toChatMessage = (raw: RawChatMessage | ChatMessage | null | undefined): ChatMessage =>
  normalizeChatMessage(raw, { resolveAvatarUrl: getProfileImageValue });

export const toChatUser = (raw: Parameters<typeof normalizeChatUser>[0]): ChatUserSummary =>
  normalizeChatUser(raw, getProfileImageValue);
