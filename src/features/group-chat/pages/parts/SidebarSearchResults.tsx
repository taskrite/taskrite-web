import React from 'react';
import UserAvatar from '@/components/ui/UserAvatar';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { translate } from '@/i18n';
import { personName } from '../../hooks/logic/conversationNaming';
import type { ConversationSidebarState } from '../../hooks/useConversationSidebar';
import type { ChatGroup, ChatUserSummary } from '../../types';
import type { PresenceStatus } from '../../utils/presence/presenceState';

type SidebarSearchResultsProps = {
  sidebar: Pick<ConversationSidebarState, 'search' | 'foundConversations' | 'foundPeople'>;
  statusOf: (username?: string) => PresenceStatus;
  onSearchMessages: (query: string) => void;
  onStartDirectChat: (person: ChatUserSummary) => void;
  renderConversation: (group: ChatGroup) => React.ReactNode;
};

const ResultTitle: React.FC<{ children: string }> = ({ children }) => (
  <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-tr-text-tertiary">{children}</p>
);

const NoResult: React.FC<{ children: string }> = ({ children }) => (
  <li className="px-2 py-2 text-[11px] text-tr-text-tertiary">{children}</li>
);

type PersonResultProps = { person: ChatUserSummary; presence: PresenceStatus; onSelect: () => void };

const PersonResult: React.FC<PersonResultProps> = ({ person, presence, onSelect }) => {
  const { theme } = useTheme();
  const name = personName(person);
  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left transition hover:bg-slate-50 text-slate-700 dark:hover:bg-slate-900 dark:text-slate-300"
      >
        <UserAvatar
          displayName={name}
          username={person.username}
          profileImageUrl={person.avatarUrl}
          size="sm"
          presence={presence}
          isDark={theme === 'dark'}
        />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{name}</span>
          <span className="block truncate text-[11px] text-slate-500">@{person.username}</span>
        </span>
      </button>
    </li>
  );
};

/** What the list search found: direct messages, groups and people, and the way to search inside messages. */
export const SidebarSearchResults: React.FC<SidebarSearchResultsProps> = ({
  sidebar: { search, foundConversations, foundPeople },
  statusOf,
  onSearchMessages,
  onStartDirectChat,
  renderConversation,
}) => {
  const { locale } = useI18n();
  const query = search.trim();
  const groups = foundConversations.filter(group => group.isGroup);
  const direct = foundConversations.filter(group => !group.isGroup);

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => onSearchMessages(query)}
        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-blue-700 transition hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-500/10"
      >
        <svg
          className="h-4 w-4 flex-none"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <path strokeLinecap="round" d="M4 5h16v11H8l-4 4z" />
        </svg>
        <span className="min-w-0 truncate">{translate(locale, 'chatNavigation.searchMessagesFor', { query })}</span>
      </button>
      <section>
        <ResultTitle>{translate(locale, 'ui.groupChatPage.conversations')}</ResultTitle>
        <ul className="mt-1 space-y-0.5">
          {direct.length > 0 ? (
            direct.map(renderConversation)
          ) : (
            <NoResult>{translate(locale, 'ui.groupChatPage.noMatchingConversations')}</NoResult>
          )}
        </ul>
      </section>
      {groups.length > 0 && (
        <section>
          <h2 className="chat-field-label px-2">{translate(locale, 'chatNavigation.groups')}</h2>
          <ul className="space-y-0.5">{groups.map(renderConversation)}</ul>
        </section>
      )}
      <section>
        <ResultTitle>{translate(locale, 'ui.groupChatPage.people')}</ResultTitle>
        <ul className="mt-1 space-y-0.5">
          {foundPeople.length > 0 ? (
            foundPeople.map(person => (
              <PersonResult
                key={person.id}
                person={person}
                presence={statusOf(person.username)}
                onSelect={() => onStartDirectChat(person)}
              />
            ))
          ) : (
            <NoResult>{translate(locale, 'ui.groupChatPage.noPeopleFound')}</NoResult>
          )}
        </ul>
      </section>
    </div>
  );
};
