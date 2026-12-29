import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useChatHub } from '@/context/ChatHubContext';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { useNotificationPreferences } from '@/features/notifications/utils/notificationPreferences';
import { translate } from '@/i18n';
import { SESSION_SCOPE_RESET_EVENT } from '@/lib/auth/sessionScope';
import { WORKSPACE_AUTHORIZATION_CHANGED_EVENT } from '@/lib/auth/workspaceAuthorizationEvents';
import { getProfileImageValue } from '@/lib/images/profileImageUrl';
import { fetchAuthorizedGroups } from '../../api/chatGroups';
import { normalizeChatMessage } from '../../api/messageNormalization';
import { useChatActivity } from '../../context/ChatActivityContext';
import type { ChatGroup, ChatMessage, RawChatMessage } from '../../types';
import { deservesToast, isSilenced, toastGroupOf, type ToastGroup } from '../../utils/messages/chatToast';
import { ChatMessageToast } from './ChatMessageToast';

const VISIBLE_MS = 8000;
const MAX_TOASTS = 3;
/** Ids kept to recognise a message that is delivered twice. */
const MAX_SEEN = 1000;

type Toast = { message: ChatMessage; group?: ToastGroup; expiresAt: number };
type ToastScope = { userId: number; username: string; productId: number };

export default function ChatMessageToasts() {
  const { user } = useAuth();
  const { currentProductId, currentAccountId } = useProduct();
  const { chatPreviews } = useNotificationPreferences();
  if (!user?.userId || !currentProductId || !chatPreviews) return null;
  // Changing identity or workspace immediately discards previews and in-flight work.
  return (
    <ScopedChatMessageToasts
      key={`${user.userId}:${currentAccountId}:${currentProductId}`}
      userId={user.userId}
      username={user.username}
      productId={currentProductId}
    />
  );
}

/** Lets messages that arrive together share one lookup of the conversations the user may see. */
function createGroupLookup(productId: number) {
  let pending: Promise<ChatGroup[]> | undefined;
  return {
    load() {
      if (!pending) {
        const request = fetchAuthorizedGroups(productId);
        pending = request;
        void request.finally(() => {
          if (pending === request) pending = undefined;
        });
      }
      return pending;
    },
    forget() {
      pending = undefined;
    },
  };
}

/** Toasts for messages in conversations that are not on screen; they expire, and vanish once their chat is opened. */
function useIncomingToasts({ userId, username, productId }: ToastScope) {
  const { connection, isConnected } = useChatHub();
  const { joinedGroupIds } = useChatActivity();
  const location = useLocation();
  const [toasts, setToasts] = React.useState<Toast[]>([]);
  const seen = React.useRef(new Set<string>());
  const latest = React.useRef({ joinedGroupIds, location });
  latest.current = { joinedGroupIds, location };

  const isOnScreen = React.useCallback((groupId: number) => {
    const route = latest.current.location;
    return (
      route.pathname === '/crm/chat' &&
      Number(new URLSearchParams(route.search).get('groupId')) === groupId &&
      document.visibilityState === 'visible' &&
      document.hasFocus()
    );
  }, []);
  const dismiss = React.useCallback(
    (id: string) => setToasts(items => items.filter(item => item.message.id !== id)),
    [],
  );

  React.useEffect(() => {
    setToasts(items => {
      const next = items.filter(
        item => joinedGroupIds.includes(item.message.groupId) && !isOnScreen(item.message.groupId),
      );
      return next.length === items.length ? items : next;
    });
  }, [joinedGroupIds, location, isOnScreen]);

  React.useEffect(() => {
    if (!toasts.length) return;
    const timer = window.setTimeout(
      () => setToasts(items => items.filter(item => item.expiresAt > Date.now())),
      Math.max(0, Math.min(...toasts.map(item => item.expiresAt)) - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [toasts]);

  React.useEffect(() => {
    if (!connection || !isConnected) {
      setToasts([]);
      return;
    }
    let cancelled = false;
    let revision = 0;
    const authorizedGroups = createGroupLookup(productId);
    const invalidate = () => {
      revision++;
      authorizedGroups.forget();
      setToasts([]);
    };
    const isFirstDelivery = (message: ChatMessage) => {
      const key = `${message.groupId}:${message.id}`;
      if (seen.current.has(key)) return false;
      seen.current.add(key);
      if (seen.current.size > MAX_SEEN) seen.current.delete(seen.current.values().next().value!);
      return true;
    };
    const isJoined = (groupId: number) => latest.current.joinedGroupIds.includes(groupId);

    const receive = async (raw: RawChatMessage) => {
      if (!raw || typeof (raw.message ?? raw.Message) !== 'string') return;
      const message = normalizeChatMessage(raw, { resolveAvatarUrl: getProfileImageValue });
      if (!deservesToast(message, { userId, username }) || !isJoined(message.groupId)) return;
      if (!isFirstDelivery(message)) return;

      const startedAt = revision;
      const groups = await authorizedGroups.load();
      const conversation = groups.find(group => Number(group.id) === message.groupId);
      // The scope, the membership or the open conversation may have changed while the lookup ran.
      if (cancelled || startedAt !== revision || !conversation) return;
      if (!isJoined(message.groupId) || isOnScreen(message.groupId)) return;
      if (isSilenced(conversation, message, username)) return;

      const toast = { message, group: toastGroupOf(conversation), expiresAt: Date.now() + VISIBLE_MS };
      setToasts(items => [...items, toast].slice(-MAX_TOASTS));
    };
    connection.on('ReceiveMessage', receive);
    connection.on('ConversationListChanged', invalidate);
    window.addEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, invalidate);
    window.addEventListener(SESSION_SCOPE_RESET_EVENT, invalidate);
    return () => {
      cancelled = true;
      connection.off('ReceiveMessage', receive);
      connection.off('ConversationListChanged', invalidate);
      window.removeEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, invalidate);
      window.removeEventListener(SESSION_SCOPE_RESET_EVENT, invalidate);
    };
  }, [connection, isConnected, userId, username, productId, isOnScreen]);

  return { toasts, dismiss };
}

function ScopedChatMessageToasts(scope: ToastScope) {
  const { toasts, dismiss } = useIncomingToasts(scope);
  const { locale } = useI18n();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const open = (message: ChatMessage) => {
    dismiss(message.id);
    // The chat page performs its normal authorized loading on navigation.
    navigate(`/crm/chat?groupId=${message.groupId}&messageId=${message.id}`);
  };
  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 z-[1200] flex w-[360px] max-w-[calc(100vw-2rem)] flex-col gap-3"
      role="region"
      aria-label={translate(locale, 'ui.chatMessageToasts.newChatMessages')}
      aria-live="polite"
      aria-relevant="additions"
    >
      {toasts.map(({ message, group }) => (
        <ChatMessageToast
          key={message.id}
          message={message}
          group={group}
          locale={locale}
          theme={theme}
          onOpen={() => open(message)}
          onDismiss={() => dismiss(message.id)}
        />
      ))}
    </div>
  );
}
