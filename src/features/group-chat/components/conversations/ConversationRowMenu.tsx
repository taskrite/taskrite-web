import type React from 'react';
import { translate } from '@/i18n';
import type { ChatGroup } from '../../types';

type Props = {
  group: ChatGroup;
  locale: string;
  isPinBusy: boolean;
  hasUnread: boolean;
  onClose: () => void;
  onTogglePin: (group: ChatGroup) => void;
  onToggleMute?: (group: ChatGroup) => void;
  onMarkRead?: (group: ChatGroup) => void;
};

/** Pin, mute and "mark as read" for one conversation in the list. */
export function ConversationRowMenu({
  group,
  locale,
  isPinBusy,
  hasUnread,
  onClose,
  onTogglePin,
  onToggleMute,
  onMarkRead,
}: Props) {
  const item = (label: string, action: (group: ChatGroup) => void, disabled?: boolean): React.ReactNode => (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={() => {
        onClose();
        action(group);
      }}
    >
      {label}
    </button>
  );
  return (
    <div role="menu" aria-label={translate(locale, 'ui.conversationListItem.rowMenu')} className="chat-row-menu">
      {item(translate(locale, `ui.conversationListItem.${group.isPinned ? 'unpin' : 'pin'}`), onTogglePin, isPinBusy)}
      {onToggleMute &&
        item(translate(locale, group.isMuted ? 'chatNavigation.unmute' : 'chatNavigation.mute'), onToggleMute)}
      {onMarkRead && hasUnread && item(translate(locale, 'ui.conversationListItem.markRead'), onMarkRead)}
    </div>
  );
}
