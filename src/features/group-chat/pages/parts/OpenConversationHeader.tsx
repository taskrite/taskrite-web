import React from 'react';
import clsx from 'clsx';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { CallPanel } from '@/features/voice-calls/components/CallUI';
import { translate } from '@/i18n';
import type { GroupInfoTab } from '../../components/details/GroupInfoAside';
import { ChatConversationHeader } from '../../components/conversations/ChatConversationHeader';
import { PinnedMessagesBar } from '../../components/messages/PinnedMessagesBar';
import { ChatSearchBar } from '../../components/search/ChatSearchBar';
import { personName } from '../../hooks/logic/conversationNaming';
import type { ConversationSummary } from '../../hooks/logic/conversationSummary';
import { pinnedPreview } from '../../hooks/logic/messagePreview';
import type { ChatSearch } from '../../hooks/useChatSearch';
import type { GroupDetailsPanel } from '../../hooks/useGroupDetails';
import type { MessagePins } from '../../hooks/useMessagePins';
import type { SharedContent } from '../../hooks/useSharedContent';
import type { ChatGroup, ChatUserSummary } from '../../types';
import type { PresenceStatus } from '../../utils/presence/presenceState';

type HeaderMenu = { open: boolean; toggle: () => void; close: () => void };

type OpenConversationHeaderProps = {
  group: ChatGroup;
  summary: ConversationSummary;
  members: ChatUserSummary[];
  people: ChatUserSummary[];
  statusOf: (username?: string) => PresenceStatus;
  menu: HeaderMenu;
  search: ChatSearch;
  details: GroupDetailsPanel;
  shared: SharedContent;
  pins: MessagePins;
  pinBusy: boolean;
  /** Set while the live connection is down. */
  connectionNotice: string | null;
  onBack: () => void;
  onOpenSearch: () => void;
  onTogglePin: () => void;
  /** Undefined when the server has no mute. */
  onToggleMute: (() => void) | undefined;
  onScrollToMessage: (messageId: string) => void;
};

const personView = (person: ChatUserSummary) => ({
  displayName: personName(person),
  username: person.username,
  avatarUrl: person.avatarUrl,
});

/** The first kind of shared item the conversation has; tasks when it has none. */
function firstFilledTab({
  connectedTasks,
  connectedTickets,
  connectedFiles,
  connectedLinks,
}: SharedContent): GroupInfoTab {
  if (connectedTasks.length || connectedTickets.length) return 'tasks';
  if (connectedFiles.length) return 'files';
  return connectedLinks.length ? 'links' : 'tasks';
}

const TitleBar: React.FC<OpenConversationHeaderProps> = ({
  group,
  summary: { title, statusText, directTarget },
  members,
  statusOf,
  menu,
  search,
  details,
  shared,
  pins,
  pinBusy,
  onBack,
  onOpenSearch,
  onTogglePin,
  onToggleMute,
}) => {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  return (
    <ChatConversationHeader
      group={group}
      title={title}
      statusText={statusText}
      directTarget={directTarget ? { ...personView(directTarget), presence: statusOf(directTarget.username) } : null}
      isDark={theme === 'dark'}
      locale={locale}
      headerCopy={{
        pin: translate(locale, 'ui.groupChatPage.pin'),
        unpin: translate(locale, 'ui.groupChatPage.unpin'),
        search: translate(locale, 'ui.groupChatPage.searchMessages'),
        details: translate(locale, 'ui.groupChatPage.details'),
        more: translate(locale, 'ui.groupChatPage.more'),
        contextHint: translate(locale, 'ui.groupChatPage.linkedWorkTicketsFiles'),
      }}
      borderClassName={workspace.border}
      backgroundClassName={workspace.pageAltBg}
      searchOpen={search.open}
      menuOpen={menu.open}
      pinBusy={pinBusy}
      onBack={onBack}
      onToggleSearch={() => {
        menu.close();
        onOpenSearch();
      }}
      onToggleMenu={menu.toggle}
      onCloseMenu={menu.close}
      onTogglePin={onTogglePin}
      onOpenDetails={() => details.show()}
      detailsOpen={details.open}
      pinnedCount={pins.available ? pins.pins.length : undefined}
      onOpenPinned={() => {
        menu.close();
        details.show();
      }}
      onToggleMute={onToggleMute}
      members={members.map(personView)}
      onToggleDetails={() => {
        menu.close();
        details.toggle();
      }}
      onToggleConnections={() => {
        menu.close();
        // Shared items live in the details panel: open it on the first kind that has something.
        details.show(firstFilledTab(shared));
      }}
    />
  );
};

/** Everything above the messages: the title or search bar, pinned messages, a running call and connection trouble. */
export const OpenConversationHeader: React.FC<OpenConversationHeaderProps> = props => {
  const { group, summary, members, people, search, pins, connectionNotice, details, onScrollToMessage } = props;
  const { locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const isDark = theme === 'dark';
  return (
    <>
      {search.open ? (
        <div className={clsx('flex-shrink-0 border-b', workspace.border, workspace.pageAltBg)}>
          <ChatSearchBar
            search={search.server}
            locale={locale}
            conversationLabel={group.isGroup ? `# ${group.name}` : summary.title}
            canSearchAll
            people={search.server.scope === 'all' ? people : members}
            onStep={search.step}
            onClose={search.close}
          />
        </div>
      ) : (
        <TitleBar {...props} />
      )}
      {pins.available && pins.pins.length > 0 && (
        <PinnedMessagesBar
          pins={pins.pins}
          locale={locale}
          formatPreview={text => pinnedPreview(text, locale)}
          onOpen={onScrollToMessage}
          onShowAll={() => details.show()}
          onUnpin={messageId => void pins.unpin(messageId)}
        />
      )}
      <div
        className={`tr-calls flex-shrink-0 ${isDark /* eslint-disable-line no-restricted-syntax -- CSS/library theme hook, not a Tailwind utility */ ? 'tr-calls-dark' : ''}`}
      >
        <CallPanel groupId={group.id} />
      </div>
      {connectionNotice && (
        <div className="chat-connection-notice" role="status">
          {connectionNotice}
        </div>
      )}
    </>
  );
};
