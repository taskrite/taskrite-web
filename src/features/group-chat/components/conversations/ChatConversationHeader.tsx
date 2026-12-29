import type React from 'react';
import clsx from 'clsx';
import UserAvatar from '@/components/ui/UserAvatar';
import { VoiceCallButton } from '@/features/voice-calls/components/CallUI';
import { translate } from '@/i18n';
import type { ChatGroup } from '../../types';
import { ConversationHeaderMenu } from './ConversationHeaderMenu';
import { HeaderAvatar, type HeaderDirectTarget } from './HeaderAvatar';

export type ChatHeaderCopy = {
  pin: string;
  unpin: string;
  search: string;
  details: string;
  more: string;
  contextHint: string;
};

type HeaderMember = { displayName: string; username?: string; avatarUrl?: string | null };

type ChatConversationHeaderProps = {
  group: ChatGroup;
  title: string;
  statusText: string;
  directTarget?: HeaderDirectTarget | null;
  isDark: boolean;
  locale: string;
  headerCopy: ChatHeaderCopy;
  borderClassName: string;
  backgroundClassName: string;
  searchOpen: boolean;
  menuOpen: boolean;
  pinBusy: boolean;
  /** Details panel visibility, for the header's own panel toggle. */
  detailsOpen?: boolean;
  /** Number of pinned messages; the pinned button shows when defined and above zero. */
  pinnedCount?: number;
  onOpenPinned?: () => void;
  /** Mute toggle in the overflow menu (state from group.isMuted); omitted when the server has no mute. */
  onToggleMute?: () => void;
  /** Group members for the avatar stack beside the actions. */
  members?: HeaderMember[];
  onBack: () => void;
  onToggleSearch: () => void;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onTogglePin: () => void;
  onOpenDetails: () => void;
  onToggleDetails?: () => void;
  onToggleConnections: () => void;
};

const MAX_FACES = 3;

/** Up to three faces; with more members the third place says how many others there are. */
function MemberStack({
  members,
  label,
  isDark,
  onClick,
}: {
  members: HeaderMember[];
  label: string;
  isDark: boolean;
  onClick: () => void;
}) {
  const overflows = members.length > MAX_FACES;
  const faces = members.slice(0, overflows ? MAX_FACES - 1 : MAX_FACES);
  return (
    <button
      type="button"
      onClick={onClick}
      className="chat-header-members mr-2 hidden items-center lg:flex"
      aria-label={label}
      title={members.map(member => member.displayName).join(', ')}
    >
      {faces.map(member => (
        <UserAvatar
          key={member.username ?? member.displayName}
          displayName={member.displayName}
          username={member.username}
          profileImageUrl={member.avatarUrl}
          size="sm"
          isDark={isDark}
        />
      ))}
      {overflows && <span className="chat-header-members-more">+{members.length - faces.length}</span>}
    </button>
  );
}

function PinnedButton({ count, locale, onClick }: { count: number; locale: string; onClick: () => void }) {
  const title = translate(locale, 'chatPins.title');
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx('relative flex', headerButtonClass(false))}
      title={title}
      aria-label={`${title} (${count})`}
    >
      <svg
        className="h-4 w-4"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M15 4l5 5-4 2-3 3 1 5-9-9 5 1 3-3z M4 20l5-5" />
      </svg>
      <span
        className="absolute right-1 top-1 min-w-[14px] rounded-full bg-slate-700 px-1 text-center text-[11px] font-semibold leading-[14px] text-white dark:bg-slate-300 dark:text-slate-900"
        aria-hidden="true"
      >
        {count}
      </span>
    </button>
  );
}

const headerButtonClass = (active: boolean) =>
  clsx(
    'h-9 w-9 items-center justify-center rounded-lg transition',
    active
      ? 'bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-white'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100',
  );

const HeaderIcon = ({ children }: { children: React.ReactNode }) => (
  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
    {children}
  </svg>
);

/** Conversation title bar: avatar, name, presence line, search toggle, call button and the overflow menu. */
export function ChatConversationHeader({
  group,
  title,
  statusText,
  directTarget,
  isDark,
  locale,
  headerCopy,
  borderClassName,
  backgroundClassName,
  searchOpen,
  menuOpen,
  pinBusy,
  detailsOpen = false,
  members,
  pinnedCount,
  onOpenPinned,
  onToggleMute,
  onBack,
  onToggleSearch,
  onToggleMenu,
  onCloseMenu,
  onTogglePin,
  onOpenDetails,
  onToggleDetails,
  onToggleConnections,
}: ChatConversationHeaderProps) {
  return (
    <div
      className={clsx(
        'chat-conversation-header flex-shrink-0 border-b px-3 py-2 sm:px-4',
        borderClassName,
        backgroundClassName,
      )}
    >
      <div className="flex min-h-[44px] items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-1 md:gap-3">
          <button
            type="button"
            onClick={onBack}
            className="-ml-2 flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full transition md:hidden text-slate-900 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
            aria-label={translate(locale, 'chatNavigation.backToList')}
          >
            <svg
              className="h-[22px] w-[22px]"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          <HeaderAvatar group={group} directTarget={directTarget} isDark={isDark} />
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <h2 title={title} className="truncate text-base font-semibold leading-5 text-tr-text-primary">
                {title}
              </h2>
            </div>
            <p className="mt-0.5 truncate text-xs text-tr-text-tertiary">{statusText}</p>
          </div>
        </div>
        <div className="relative flex shrink-0 items-center gap-0.5">
          {group.isGroup && members && members.length > 0 && (
            <MemberStack members={members} label={headerCopy.details} isDark={isDark} onClick={onOpenDetails} />
          )}
          <button
            onClick={onToggleSearch}
            className={clsx('flex', headerButtonClass(searchOpen))}
            title={headerCopy.search}
            aria-label={headerCopy.search}
          >
            <HeaderIcon>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </HeaderIcon>
          </button>
          <VoiceCallButton groupId={group.id} isGroup={group.isGroup !== false} />
          {onOpenPinned && pinnedCount !== undefined && pinnedCount > 0 && (
            <PinnedButton count={pinnedCount} locale={locale} onClick={onOpenPinned} />
          )}
          {onToggleDetails && (
            <button
              type="button"
              onClick={onToggleDetails}
              className={clsx('hidden md:flex', headerButtonClass(detailsOpen))}
              title={headerCopy.details}
              aria-label={headerCopy.details}
              aria-pressed={detailsOpen}
            >
              <HeaderIcon>
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <path strokeLinecap="round" d="M15 4v16" />
              </HeaderIcon>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMenu}
            className={clsx('flex', headerButtonClass(menuOpen))}
            title={headerCopy.more}
            aria-label={headerCopy.more}
            aria-expanded={menuOpen}
          >
            <HeaderIcon>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6h.01M12 12h.01M12 18h.01" />
            </HeaderIcon>
          </button>
          {menuOpen && (
            <ConversationHeaderMenu
              group={group}
              locale={locale}
              headerCopy={headerCopy}
              pinBusy={pinBusy}
              onClose={onCloseMenu}
              onTogglePin={onTogglePin}
              onToggleMute={onToggleMute}
              onOpenDetails={onOpenDetails}
              onToggleConnections={onToggleConnections}
            />
          )}
        </div>
      </div>
    </div>
  );
}
