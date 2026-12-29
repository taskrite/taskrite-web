import { translate } from '@/i18n';
import UserAvatar from '@/components/ui/UserAvatar';
import type { ChatMessage } from '../../types';
import { chatToastPreview, type ToastGroup } from '../../utils/messages/chatToast';

/** A new message as a small card: a click opens it, the cross dismisses it. */
export function ChatMessageToast({
  message,
  group,
  locale,
  theme,
  onOpen,
  onDismiss,
}: {
  message: ChatMessage;
  /** Set for group conversations; the card then shows the group and names the sender below it. */
  group?: ToastGroup;
  locale: string;
  theme: string;
  onOpen: () => void;
  onDismiss: () => void;
}) {
  const senderName =
    [message.name, message.surname].filter(value => typeof value === 'string' && value.trim()).join(' ') ||
    message.username;
  const groupName = group && (group.name || translate(locale, 'ui.chatMessageToasts.groupChat'));
  return (
    <div
      className={`pointer-events-auto flex items-start gap-2 rounded-xl border p-3 shadow-2xl ${theme === 'dark' ? 'border-slate-700 bg-slate-900 text-slate-100' : 'border-slate-200 bg-white text-slate-900'}`}
    >
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 gap-3 rounded-lg text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500"
      >
        <UserAvatar
          displayName={groupName ?? senderName}
          username={group ? undefined : message.username}
          profileImageUrl={group ? group.photoUrl : message.avatarUrl}
          size="md"
          isDark={theme === 'dark'}
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[11px] font-medium text-blue-500" title={groupName}>
            {groupName ?? translate(locale, 'ui.chatMessageToasts.newMessage')}
          </span>
          <span className="block truncate text-sm font-semibold">{senderName}</span>
          <span className="mt-1 block break-words text-sm opacity-80">{chatToastPreview(message.message, locale)}</span>
        </span>
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={translate(locale, 'ui.chatMessageToasts.dismissNotification')}
        className="rounded px-2 py-1 text-lg opacity-60 hover:opacity-100 focus-visible:outline focus-visible:outline-2"
      >
        ×
      </button>
    </div>
  );
}
