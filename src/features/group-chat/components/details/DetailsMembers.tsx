import React from 'react';
import SearchRounded from '@/components/icons/material/SearchRounded';
import type { ChatGroup, ChatUserSummary } from '../../types';
import { chatPanelText } from '../../utils/chatPanelText';
import { filterMembersByName, sortMembersByPresence } from '../../utils/details/conversationMembers';
import type { PresenceStatus } from '../../utils/presence/presenceState';
import { ChatListWindow } from '../ChatListWindow';
import { MemberList, type MemberActions } from './MemberList';

const PAGE_SIZE = 24;

export type DetailsMembersProps = MemberActions & {
  group: ChatGroup;
  locale: string;
  isDark: boolean;
  canManage: boolean;
  currentUsername: string;
  groupUsers: ChatUserSummary[];
  presenceStatuses: Map<string, PresenceStatus>;
  presenceHydrated: boolean;
  memberSearch: string;
  onMemberSearchChange: (value: string) => void;
  onShowAddMember: () => void;
};

/** Every member with a name filter, shown a page at a time. */
export function DetailsMembers({
  group,
  locale,
  isDark,
  canManage,
  currentUsername,
  groupUsers,
  presenceStatuses,
  presenceHydrated,
  memberSearch,
  onMemberSearchChange,
  onShowAddMember,
  onStartDirectChat,
  onRemoveMember,
}: DetailsMembersProps) {
  const [limit, setLimit] = React.useState(PAGE_SIZE);
  React.useEffect(() => {
    setLimit(PAGE_SIZE);
  }, [memberSearch]);
  const text = (key: string) => chatPanelText(locale, key);
  const members = filterMembersByName(
    sortMembersByPresence(groupUsers, presenceStatuses, presenceHydrated),
    memberSearch,
  );
  return (
    <>
      <div className="chat-panel-toolbar">
        <label className="chat-panel-search">
          <SearchRounded fontSize="small" aria-hidden="true" />
          <input
            value={memberSearch}
            onChange={event => onMemberSearchChange(event.target.value)}
            placeholder={text('memberSearch')}
            aria-label={text('memberSearch')}
          />
        </label>
        {canManage && group.isGroup !== false && (
          <button type="button" className="chat-panel-primary" onClick={onShowAddMember}>
            {text('actionAddMember')}
          </button>
        )}
      </div>
      {members.length === 0 ? (
        <p className="chat-details-empty">{text('noMembers')}</p>
      ) : (
        <MemberList
          members={members.slice(0, limit)}
          group={group}
          locale={locale}
          isDark={isDark}
          canManage={canManage}
          currentUsername={currentUsername}
          presenceStatuses={presenceStatuses}
          presenceHydrated={presenceHydrated}
          onStartDirectChat={onStartDirectChat}
          onRemoveMember={onRemoveMember}
        />
      )}
      <ChatListWindow
        count={members.length}
        limit={limit}
        onMore={() => setLimit(current => current + PAGE_SIZE)}
        locale={locale}
      />
    </>
  );
}
