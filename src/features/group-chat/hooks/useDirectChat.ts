import API_URLS from '@/config/apiConfig';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { authPost } from '@/lib/api/apiClient';
import { ensureApiSuccess, getApiErrorMessage } from '@/lib/api/apiErrors';
import { getSessionScopeVersion } from '@/lib/auth/sessionScope';
import { findConversationOfTwo } from './logic/conversationList';
import type { ConversationStore } from './useConversationStore';

type DirectChatOptions = {
  productId: number | undefined;
  username: string;
  store: Pick<ConversationStore, 'groups' | 'setGroups' | 'selectConversation'>;
  onStart: () => void;
};

/** Opens the direct conversation with a person, creating it when there is none yet. */
export function useDirectChat({
  productId,
  username,
  store: { groups, setGroups, selectConversation },
  onStart,
}: DirectChatOptions) {
  const { addNotification } = useNotification();
  const { locale } = useI18n();
  return async (person: { username: string }) => {
    onStart();
    const existing = findConversationOfTwo(groups, person.username, username);
    if (existing) {
      selectConversation(existing);
      return;
    }
    const session = getSessionScopeVersion();
    try {
      const response = await authPost(API_URLS.chatCreateDirectGroup, {
        productId,
        usernames: [username, person.username],
      });
      await ensureApiSuccess(response, 'message.send');
      const created = await response.json();
      if (!created) return;
      setGroups(current => (current.some(group => group.id === created.id) ? current : [...current, created]));
      selectConversation(created);
    } catch (error) {
      if (session === getSessionScopeVersion())
        addNotification(getApiErrorMessage(error, { locale, operation: 'message.send' }), 'error');
    }
  };
}
