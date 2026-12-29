import API_URLS from '@/config/apiConfig';
import { authPost } from '@/lib/api/apiClient';
import { logApiFailure } from '@/lib/api/apiErrors';
import { isCanonicalChatMessageId } from '../utils/messages/messageMerging';
import type { ChatMessage } from '../types';
import { findServerCopy } from './logic/outgoingMessage';

type ReactionToggleOptions = {
  selectedGroupId: number | null;
  refreshMessages: (groupId: number) => Promise<ChatMessage[]>;
  invalidateReaction: (messageId: string) => void;
  onToggled: () => void;
};

/** Adds or removes the user's reaction. A message just sent is first looked up by its server id. */
export function useReactionToggle({
  selectedGroupId,
  refreshMessages,
  invalidateReaction,
  onToggled,
}: ReactionToggleOptions) {
  const serverIdOf = async (message: ChatMessage): Promise<number | null> => {
    if (isCanonicalChatMessageId(message.id)) return Number(message.id);
    if (!selectedGroupId) return null;
    const serverCopy = findServerCopy(message, await refreshMessages(selectedGroupId));
    return serverCopy ? Number(serverCopy.id) : null;
  };

  return async (message: ChatMessage, emoji: string) => {
    try {
      const messageId = await serverIdOf(message);
      if (messageId === null) return;
      await authPost(API_URLS.chatToggleReaction, { messageId, emoji });
      invalidateReaction(String(messageId));
      onToggled();
    } catch (error) {
      logApiFailure('Error toggling reaction:', error);
    }
  };
}
