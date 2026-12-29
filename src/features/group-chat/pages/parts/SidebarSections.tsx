import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { translate } from '@/i18n';
import { ChatListWindow } from '../../components/ChatListWindow';
import type { NewChatMode } from '../../components/conversations/NewChatDialog';
import type { ConversationFilter, ConversationSidebarState } from '../../hooks/useConversationSidebar';
import type { ChatGroup } from '../../types';

type SidebarSectionsProps = {
  sidebar: ConversationSidebarState;
  onNewChat: (mode: NewChatMode) => void;
  renderConversation: (group: ChatGroup) => React.ReactNode;
};

type SectionProps = {
  id: string;
  title: string;
  /** The section's "+" button. */
  add?: { label: string; onClick: () => void };
  children: React.ReactNode;
};

const Section: React.FC<SectionProps> = ({ id, title, add, children }) => (
  <section aria-labelledby={`chat-section-${id}`}>
    <div className="chat-sidebar-section-title">
      <h2 id={`chat-section-${id}`}>{title}</h2>
      {add && (
        <button type="button" onClick={add.onClick} aria-label={add.label} title={add.label}>
          <svg
            className="h-3.5 w-3.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path strokeLinecap="round" d="M12 5v14M5 12h14" />
          </svg>
        </button>
      )}
    </div>
    <ul className="space-y-px">{children}</ul>
  </section>
);

const EmptyList: React.FC<{ filter: ConversationFilter }> = ({ filter }) => {
  const { locale } = useI18n();
  if (filter === 'all')
    return (
      <li className="chat-empty-state mx-1.5 mt-6 rounded-xl border border-dashed border-slate-300 p-4 text-[13px] leading-normal text-tr-text-secondary dark:border-slate-700">
        {translate(locale, 'chatEmpty.sidebarHint')}
      </li>
    );
  return (
    <li className="px-2 py-3 text-xs text-tr-text-tertiary">
      {translate(locale, filter === 'unread' ? 'ui.groupChatPage.noUnreadConversations' : 'chatNavigation.noMentions')}
    </li>
  );
};

/** The conversation list as in the design: pinned first, then channels (groups), then direct messages. */
export const SidebarSections: React.FC<SidebarSectionsProps> = ({ sidebar, onNewChat, renderConversation }) => {
  const { locale, t } = useI18n();
  const { visible, visiblePinned, filter, limit, showMore } = sidebar;
  const shown = visible.slice(0, limit);
  const pinnedIds = new Set(visiblePinned.map(group => group.id));
  const pinned = shown.filter(group => pinnedIds.has(group.id));
  const channels = shown.filter(group => !pinnedIds.has(group.id) && group.isGroup);
  const direct = shown.filter(group => !pinnedIds.has(group.id) && !group.isGroup);

  return (
    <>
      {visible.length > 0 ? (
        <div className="chat-sidebar-sections">
          {pinned.length > 0 && (
            <Section id="pinned" title={translate(locale, 'chatNavigation.sectionPinned')}>
              {pinned.map(renderConversation)}
            </Section>
          )}
          {channels.length > 0 && (
            <Section
              id="channels"
              title={translate(locale, 'chatNavigation.sectionChannels')}
              add={{ label: t('groupChat.createGroup'), onClick: () => onNewChat('channel') }}
            >
              {channels.map(renderConversation)}
            </Section>
          )}
          {direct.length > 0 && (
            <Section
              id="direct"
              title={translate(locale, 'chatNavigation.sectionDirect')}
              add={{
                label: translate(locale, 'ui.groupChatPage.startConversation'),
                onClick: () => onNewChat('direct'),
              }}
            >
              {direct.map(renderConversation)}
            </Section>
          )}
        </div>
      ) : (
        <ul className="space-y-0.5">
          <EmptyList filter={filter} />
        </ul>
      )}
      <ChatListWindow count={visible.length} limit={limit} onMore={showMore} locale={locale}>
        {null}
      </ChatListWindow>
    </>
  );
};
