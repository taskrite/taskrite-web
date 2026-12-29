import React from 'react';
import clsx from 'clsx';
import UserAvatar from '@/components/ui/UserAvatar';
import { translate } from '@/i18n';
import type { ChatGroup, ChatUserSummary } from '../../types';
import { resolvePresence, type PresenceStatus } from '../../utils/presence/presenceState';
import { BellOffIcon, GroupIcon } from '../ChatIcons';
import { AuthenticatedImage } from '../media/AuthenticatedImage';
import { useCloseOnOutsideClick } from '../useCloseOnOutsideClick';
import { ConversationRowMenu } from './ConversationRowMenu';

type ConversationMember = NonNullable<ChatGroup['users']>[number] | ChatUserSummary;

type ConversationListItemProps = {
  group: ChatGroup;
  allUsers: ChatUserSummary[];
  previewUsers: ConversationMember[];
  unreadCount: number;
  isSelected: boolean;
  isDark: boolean;
  isPinBusy: boolean;
  locale: string;
  username: string;
  presenceStatuses: Map<string, PresenceStatus>;
  presenceHydrated: boolean;
  typingUsers: Set<string>;
  buildDisplayName: (name?: string | null, surname?: string | null, fallback?: string) => string;
  formatLastMessagePreview: (message: string) => string;
  formatTimestamp: (value?: string | null) => string;
  onSelect: (group: ChatGroup) => void;
  onTogglePin: (group: ChatGroup) => void;
  onToggleMute?: (group: ChatGroup) => void;
  onMarkRead?: (group: ChatGroup) => void;
};

/** One conversation in the sidebar: photo, name, unread and mention markers, and its own small menu. */
export const ConversationListItem: React.FC<ConversationListItemProps> = ({
  group,
  allUsers,
  previewUsers,
  unreadCount,
  isSelected,
  isDark,
  isPinBusy,
  locale,
  username,
  presenceStatuses,
  presenceHydrated,
  typingUsers,
  buildDisplayName,
  formatLastMessagePreview,
  formatTimestamp,
  onSelect,
  onTogglePin,
  onToggleMute,
  onMarkRead,
}) => {
  const [menuOpen, setMenuOpen] = React.useState(false);
  const itemRef = React.useRef<HTMLLIElement>(null);
  const closeMenu = React.useCallback(() => setMenuOpen(false), []);
  useCloseOnOutsideClick(menuOpen, itemRef, closeMenu);
  const shouldShowUnreadBadge = !isSelected && unreadCount > 0;
  const isGroupChat = group.isGroup ?? false;
  const directTarget = isGroupChat ? undefined : previewUsers.find(member => member.username !== username);
  // The user list is fresher than the copy inside the conversation.
  const resolvedTarget =
    directTarget && (allUsers.find(member => member.username === directTarget.username) ?? directTarget);
  const displayTitle = resolvedTarget
    ? buildDisplayName(resolvedTarget.name, resolvedTarget.surname, resolvedTarget.username)
    : group.name;
  const isTyping = resolvedTarget
    ? typingUsers.has(resolvedTarget.username)
    : previewUsers.some(member => typingUsers.has(member.username));
  const preview = isTyping
    ? translate(locale, 'ui.conversationListItem.typing')
    : formatLastMessagePreview(group.lastMessage || '');
  const timestamp = formatTimestamp(group.lastMessageSentAt);

  // Compact single-line rows (as in channel sidebars): photo, name, then mention and unread markers.
  // The last message stays available as the row's tooltip and to screen readers.
  const rowSummary = [timestamp, preview].filter(Boolean).join(' · ');
  const groupIcon = <GroupIcon className="h-3.5 w-3.5" aria-hidden="true" />;
  const avatar = () => {
    if (!isGroupChat)
      return (
        <UserAvatar
          displayName={displayTitle}
          username={resolvedTarget?.username}
          profileImageUrl={resolvedTarget?.avatarUrl ?? group.photoUrl}
          size="sm"
          presence={
            resolvedTarget ? resolvePresence(presenceStatuses, resolvedTarget.username, presenceHydrated) : 'unknown'
          }
          roundedClassName="rounded-full"
          isDark={isDark}
          className="h-full w-full"
        />
      );
    if (group.photoUrl)
      return (
        <AuthenticatedImage
          src={group.photoUrl}
          alt={displayTitle}
          className="h-full w-full rounded-lg object-cover"
          fallback={groupIcon}
        />
      );
    return (
      <>
        <span aria-hidden="true" className="md:hidden">
          #
        </span>
        <span className="hidden md:inline">{groupIcon}</span>
      </>
    );
  };

  return (
    <li
      ref={itemRef}
      className="chat-conversation-item group"
      data-unread={shouldShowUnreadBadge || undefined}
      data-menu-open={menuOpen || undefined}
      onKeyDown={event => {
        if (event.key === 'Escape' && menuOpen) {
          event.stopPropagation();
          closeMenu();
        }
      }}
    >
      <button
        type="button"
        title={rowSummary || undefined}
        className={clsx(
          'chat-conversation-row relative flex w-full items-center gap-3 px-4 py-2.5 text-left text-[15px] transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 max-md:min-h-[64px] md:gap-2.5 md:rounded-lg md:px-2.5 md:py-1.5 md:text-sm',
          group.isMuted && !isSelected && 'opacity-60',
          isSelected
            ? 'bg-blue-100/80 font-medium text-blue-950 dark:bg-blue-500/20 dark:text-white'
            : shouldShowUnreadBadge && !group.isMuted
              ? 'font-semibold text-slate-900 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-900/70'
              : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900/70',
        )}
        aria-current={isSelected ? 'true' : undefined}
        onClick={() => onSelect(group)}
      >
        <span
          className={clsx(
            'relative flex h-11 w-11 flex-shrink-0 items-center justify-center text-[14px] font-semibold md:h-7 md:w-7 md:text-[11px]',
            isGroupChat ? 'max-md:rounded-full md:rounded-lg' : 'rounded-full',
            isGroupChat && group.photoUrl
              ? 'bg-transparent'
              : isGroupChat
                ? 'bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-100 md:bg-blue-600 md:text-white'
                : 'bg-slate-500 text-white dark:bg-slate-700',
          )}
        >
          {avatar()}
        </span>
        <span className="min-w-0 flex-1 md:truncate">
          <span className="flex items-baseline gap-2">
            <span className="min-w-0 flex-1 truncate leading-5">{displayTitle}</span>
            {group.isPinned && (
              <span
                className="chat-pinned-marker flex-none self-center text-slate-400 dark:text-slate-500"
                title={translate(locale, 'ui.conversationListItem.pinned')}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M16 3a1 1 0 0 1 .7 1.7L15.4 6l2.3 5.3 1.6.7a1 1 0 0 1 .3 1.6L16.4 16.8l-.1.1-3.3-3.3-6.3 6.3a1 1 0 0 1-1.4-1.4l6.3-6.3-3.3-3.3.1-.1L11.6 5.6a1 1 0 0 1 1.6.3l.7 1.6L15.3 5l-.3-.3A1 1 0 0 1 16 3z" />
                </svg>
                <span className="sr-only">{translate(locale, 'ui.conversationListItem.pinned')}</span>
              </span>
            )}
            {timestamp && (
              <span
                className={clsx(
                  'flex-none text-[12px] font-normal md:hidden',
                  shouldShowUnreadBadge ? 'text-blue-600 dark:text-blue-300' : 'text-slate-400',
                )}
              >
                {timestamp}
              </span>
            )}
          </span>
          {preview && (
            <span
              aria-hidden="true"
              className={clsx(
                'block truncate text-[13px] font-normal md:hidden',
                isTyping
                  ? 'text-blue-600 dark:text-blue-300'
                  : shouldShowUnreadBadge
                    ? 'text-slate-700 dark:text-slate-300'
                    : 'text-slate-500',
              )}
            >
              {preview}
            </span>
          )}
        </span>
        {isTyping && (
          <span className="hidden shrink-0 text-[11px] font-normal text-blue-600 md:inline dark:text-blue-300">
            {translate(locale, 'ui.conversationListItem.typing')}
          </span>
        )}
        <span className="sr-only">
          {rowSummary ||
            (isGroupChat
              ? `${previewUsers.length || 0} ${translate(locale, 'ui.conversationListItem.members')}`
              : `@${resolvedTarget?.username || group.name}`)}
        </span>
        {group.isMuted && (
          <span className="chat-muted-marker" title={translate(locale, 'chatNavigation.muted')}>
            <BellOffIcon width="14" height="14" aria-hidden="true" />
            <span className="sr-only">{translate(locale, 'chatNavigation.muted')}</span>
          </span>
        )}
        {group.hasMention && (
          <span className="chat-mention-marker" title={translate(locale, 'chatNavigation.mention')}>
            <span aria-hidden="true">@</span>
            <span className="sr-only">{translate(locale, 'chatNavigation.mention')}</span>
          </span>
        )}
        {shouldShowUnreadBadge && (
          <span
            className={clsx(
              'flex h-[18px] min-w-[20px] shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold leading-none',
              group.isMuted
                ? 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-200'
                : 'bg-blue-600 text-white dark:bg-blue-500',
            )}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
            <span className="sr-only">{translate(locale, 'chatNavigation.unread', { count: unreadCount })}</span>
          </span>
        )}
      </button>
      <button
        type="button"
        className={clsx(
          'chat-pin-button hidden rounded-md p-1 opacity-0 transition md:block focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 group-hover:opacity-100 group-focus-within:opacity-100',
          menuOpen && 'opacity-100',
          'text-slate-500 hover:bg-blue-50 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200',
        )}
        onClick={() => setMenuOpen(current => !current)}
        aria-label={translate(locale, 'ui.conversationListItem.rowMenu')}
        title={translate(locale, 'ui.conversationListItem.rowMenu')}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
      >
        <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="5" cy="12" r="1.6" />
          <circle cx="12" cy="12" r="1.6" />
          <circle cx="19" cy="12" r="1.6" />
        </svg>
      </button>
      {menuOpen && (
        <ConversationRowMenu
          group={group}
          locale={locale}
          isPinBusy={isPinBusy}
          hasUnread={unreadCount > 0}
          onClose={closeMenu}
          onTogglePin={onTogglePin}
          onToggleMute={onToggleMute}
          onMarkRead={onMarkRead}
        />
      )}
    </li>
  );
};
