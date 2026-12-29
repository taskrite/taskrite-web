import React from 'react';
import clsx from 'clsx';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { ChatConversationRail } from '../../components/conversations/ChatConversationRail';
import { conversationLabel, directPartner } from '../../hooks/logic/conversationNaming';
import type { useConversationRail } from '../../hooks/useChatLayout';
import type { ConversationSidebarState } from '../../hooks/useConversationSidebar';
import type { ChatGroup, ChatUserSummary } from '../../types';

type CollapsedConversationRailProps = {
  selectedId: number;
  rail: ReturnType<typeof useConversationRail>;
  sidebar: Pick<ConversationSidebarState, 'visible' | 'unreadCountOf'>;
  people: ChatUserSummary[];
  username: string;
  onSelect: (group: ChatGroup) => void;
};

/** The conversation list as icons, for medium screens with an open conversation. */
export const CollapsedConversationRail: React.FC<CollapsedConversationRailProps> = ({
  selectedId,
  rail,
  sidebar,
  people,
  username,
  onSelect,
}) => {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const conversations = sidebar.visible.map(group => {
    const partner = group.isGroup ? null : directPartner(group, username, people);
    return {
      group,
      label: conversationLabel(group, username, people),
      person: partner ? { username: partner.username, avatarUrl: partner.avatarUrl } : null,
      unread: sidebar.unreadCountOf(group.id),
    };
  });
  return (
    <>
      <div
        className={clsx(
          'hidden flex-shrink-0 border-r md:block xl:hidden',
          getWorkspaceStyles(theme).border,
          'bg-slate-50 dark:bg-slate-950',
        )}
      >
        <ChatConversationRail
          locale={locale}
          isDark={theme === 'dark'}
          selectedId={selectedId}
          conversations={conversations}
          onExpand={rail.expand}
          onSelect={onSelect}
        />
      </div>
      {rail.expanded && (
        <div
          className="absolute inset-0 z-20 hidden bg-slate-950/30 md:block xl:hidden"
          role="presentation"
          onMouseDown={rail.collapse}
        />
      )}
    </>
  );
};
