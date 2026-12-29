import React from 'react';
import clsx from 'clsx';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { translate } from '@/i18n';
import type { NewChatMode } from '../../components/conversations/NewChatDialog';
import type { ConversationSidebarState } from '../../hooks/useConversationSidebar';
import type { ChatGroup, ChatUserSummary } from '../../types';
import type { PresenceStatus } from '../../utils/presence/presenceState';
import { SidebarSearchResults } from './SidebarSearchResults';
import { SidebarSections } from './SidebarSections';
import { StrokeIcon } from './StrokeIcon';

const PENCIL_ON_SHEET_PATHS = [
  'M11 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5',
  'M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z',
];

type ConversationSidebarProps = {
  sidebar: ConversationSidebarState;
  hasSelection: boolean;
  /** On medium screens the open conversation folds the list to a rail; this shows the list over it. */
  railExpanded: boolean;
  statusOf: (username?: string) => PresenceStatus;
  onNewChat: (mode: NewChatMode) => void;
  onSearchMessages: (query: string) => void;
  onStartDirectChat: (person: ChatUserSummary) => void;
  renderConversation: (group: ChatGroup) => React.ReactNode;
};

const SidebarHeader: React.FC<Pick<ConversationSidebarProps, 'onNewChat'>> = ({ onNewChat }) => {
  const { locale, t } = useI18n();
  const { theme } = useTheme();
  return (
    <div className={clsx('flex items-center justify-between px-4 pb-2 pt-4', getWorkspaceStyles(theme).pageAltBg)}>
      <div className="min-w-0">
        <h1
          className={clsx(
            'truncate text-[24px] font-semibold tracking-tight md:text-[length:var(--tr-type-page-title)]',
            'text-slate-950 dark:text-slate-100',
          )}
        >
          {translate(locale, 'sidebar.groupChat')}
        </h1>
      </div>
      <div className="flex shrink-0 gap-1.5">
        <button
          className={clsx(
            'flex h-11 w-11 items-center justify-center rounded-full border transition md:h-8 md:w-8',
            'border-slate-300 bg-white text-slate-900 hover:bg-slate-50 md:border-blue-100 md:bg-blue-50/80 md:text-blue-600 md:hover:bg-blue-100 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-200',
          )}
          onClick={() => onNewChat('direct')}
          title={translate(locale, 'ui.groupChatPage.newMessage')}
          aria-label={translate(locale, 'ui.groupChatPage.newMessage2')}
          data-tooltip-placement="bottom"
        >
          {/* Compose glyph (pencil on a sheet): a speech bubble inside a chat screen did not read as "new message". */}
          <svg
            className="h-5 w-5 md:h-4 md:w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            {PENCIL_ON_SHEET_PATHS.map(path => (
              <path key={path} strokeLinecap="round" strokeLinejoin="round" d={path} />
            ))}
          </svg>
        </button>
        <button
          className={clsx(
            'hidden h-8 w-8 items-center justify-center rounded-full border transition md:flex',
            'border-blue-100 bg-blue-50/80 text-blue-600 hover:bg-blue-100 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200',
          )}
          onClick={() => onNewChat('channel')}
          aria-label={t('groupChat.createGroup')}
          title={t('groupChat.createGroup')}
          data-tooltip-placement="bottom"
        >
          {/* Two people plus a "+" so it reads as "new group", not "invite one person". */}
          <StrokeIcon
            className="h-4 w-4"
            strokeWidth="1.8"
            d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm-6 9a6 6 0 0 1 12 0M15.5 5.2a3 3 0 0 1 0 5.6M19 14v6m-3-3h6"
            hidden
          />
        </button>
      </div>
    </div>
  );
};

const SidebarSearchField: React.FC<{ value: string; onChange: (value: string) => void }> = ({ value, onChange }) => {
  const { locale } = useI18n();
  return (
    <div
      className={clsx(
        'flex h-11 items-center gap-2 rounded-xl border px-3 md:h-10 md:rounded-full',
        'border-transparent bg-slate-100 text-slate-500 md:border-blue-100/80 md:bg-blue-50/55 md:text-slate-400 dark:border-slate-800/80 dark:bg-slate-900 dark:text-slate-500 md:dark:bg-slate-950/55',
      )}
    >
      <StrokeIcon
        className="h-4 w-4 flex-shrink-0"
        strokeWidth="2"
        d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z"
      />
      <input
        type="search"
        aria-label={translate(locale, 'chatNavigation.search')}
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder={translate(locale, 'chatNavigation.search')}
        className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-current md:text-[13px] text-tr-text-secondary"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="rounded-md p-1 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          aria-label={translate(locale, 'ui.groupChatPage.clearSearch')}
        >
          <StrokeIcon className="h-3.5 w-3.5" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
        </button>
      )}
    </div>
  );
};

type FilterPillProps = { label: string; count: number; active: boolean; onClick: () => void };

const FilterPill: React.FC<FilterPillProps> = ({ label, count, active, onClick }) => (
  <button
    type="button"
    aria-pressed={active}
    onClick={onClick}
    className={clsx(
      'chat-filter-pill inline-flex h-[34px] min-w-0 flex-none items-center gap-1 rounded-full border px-3.5 transition md:h-6 md:px-2.5',
      active
        ? 'border-slate-900 bg-slate-900 text-white md:border-blue-200 md:bg-blue-50 md:text-blue-700 dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900 md:dark:border-blue-500/40 md:dark:bg-blue-500/15 md:dark:text-blue-200'
        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 md:text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:bg-slate-900',
    )}
  >
    <span className="truncate">{label}</span>
    {count > 0 && (
      <b
        className={clsx(
          'font-semibold',
          active && 'max-md:text-white max-md:dark:text-slate-900',
          'text-blue-700 dark:text-blue-300',
        )}
      >
        {count}
      </b>
    )}
  </button>
);

const SidebarFilters: React.FC<Pick<ConversationSidebarProps, 'sidebar'>> = ({ sidebar }) => {
  const { locale } = useI18n();
  const { filter, changeFilter, unreadConversationCount, mentionConversationCount } = sidebar;
  return (
    <div className="mt-3 flex gap-2 overflow-x-auto text-[14px] md:mt-2 md:flex-wrap md:gap-1.5 md:text-xs">
      <FilterPill
        label={translate(locale, 'ui.groupChatPage.all')}
        count={0}
        active={filter === 'all'}
        onClick={() => changeFilter('all')}
      />
      <FilterPill
        label={translate(locale, 'ui.groupChatPage.unread')}
        count={unreadConversationCount}
        active={filter === 'unread'}
        onClick={() => changeFilter('unread')}
      />
      <FilterPill
        label={translate(locale, 'chatNavigation.filterMentions')}
        count={mentionConversationCount}
        active={filter === 'mentions'}
        onClick={() => changeFilter('mentions')}
      />
    </div>
  );
};

/** The left column: new chat, search, filters and the conversation list. */
export const ConversationSidebar: React.FC<ConversationSidebarProps> = ({
  sidebar,
  hasSelection,
  railExpanded,
  statusOf,
  onNewChat,
  onSearchMessages,
  onStartDirectChat,
  renderConversation,
}) => {
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  return (
    <div
      className={clsx(
        'chat-navigation relative z-10 flex min-w-0 flex-col border-r',
        hasSelection ? 'hidden' : 'flex w-full',
        hasSelection &&
          (railExpanded
            ? 'md:absolute md:inset-y-0 md:left-0 md:z-30 md:flex md:shadow-2xl xl:static xl:z-10 xl:shadow-none'
            : 'xl:flex'),
        'md:w-[292px] md:flex-shrink-0 lg:w-[316px] xl:w-[336px]',
        workspace.border,
        workspace.pageAltBg,
      )}
    >
      <SidebarHeader onNewChat={onNewChat} />
      <div className="px-3 pb-2 pt-1.5">
        <SidebarSearchField value={sidebar.search} onChange={sidebar.setSearch} />
        <SidebarFilters sidebar={sidebar} />
      </div>
      <div className="flex-1 overflow-y-auto px-2.5 py-1.5">
        {sidebar.query ? (
          <SidebarSearchResults
            sidebar={sidebar}
            statusOf={statusOf}
            onSearchMessages={onSearchMessages}
            onStartDirectChat={onStartDirectChat}
            renderConversation={renderConversation}
          />
        ) : (
          <SidebarSections sidebar={sidebar} onNewChat={onNewChat} renderConversation={renderConversation} />
        )}
      </div>
    </div>
  );
};
