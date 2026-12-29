import ChatBubbleOutlineRounded from '@/components/icons/material/ChatBubbleOutlineRounded';
import PersonRemoveOutlined from '@/components/icons/material/PersonRemoveOutlined';
import UserAvatar from '@/components/ui/UserAvatar';
import type { ChatGroup, ChatUserSummary } from '../../types';
import { chatPanelText } from '../../utils/chatPanelText';
import { displayNameOf } from '../../utils/chatUserUtils';
import { isGroupCreator } from '../../utils/details/conversationMembers';
import { presenceStatusLabel, resolvePresence, type PresenceStatus } from '../../utils/presence/presenceState';

export type MemberActions = {
  onStartDirectChat?: (target: { id: number; username: string }) => void;
  onRemoveMember: (userId: number) => void | Promise<void>;
};

type SharedRowProps = MemberActions & {
  group: ChatGroup;
  locale: string;
  isDark: boolean;
  canManage: boolean;
  currentUsername: string;
};

function MemberRow({
  member,
  status,
  group,
  locale,
  isDark,
  canManage,
  currentUsername,
  onStartDirectChat,
  onRemoveMember,
}: SharedRowProps & { member: ChatUserSummary; status: PresenceStatus }) {
  const name = displayNameOf(member);
  const isSelf = member.username === currentUsername;
  const isOwner = isGroupCreator(group, member);
  const removable = canManage && group.isGroup !== false && !isSelf && !isOwner;
  return (
    <li className="chat-member-row">
      <UserAvatar
        displayName={name}
        username={member.username}
        profileImageUrl={member.avatarUrl}
        size="sm"
        presence={status}
        isDark={isDark}
      />
      <div className="chat-member-text">
        <p>
          <span title={name}>{name}</span>
          {isSelf && <em>{chatPanelText(locale, 'you')}</em>}
          {isOwner && <em className="is-admin">{chatPanelText(locale, 'admin')}</em>}
        </p>
        <small>
          @{member.username} · {presenceStatusLabel(status, locale)}
        </small>
      </div>
      <div className="chat-member-actions">
        {!isSelf && onStartDirectChat && (
          <button
            type="button"
            aria-label={`${chatPanelText(locale, 'message')}: ${name}`}
            title={chatPanelText(locale, 'message')}
            onClick={() => onStartDirectChat({ id: member.id, username: member.username })}
          >
            <ChatBubbleOutlineRounded fontSize="inherit" />
          </button>
        )}
        {removable && (
          <button
            type="button"
            className="is-danger"
            aria-label={`${chatPanelText(locale, 'remove')}: ${name}`}
            title={chatPanelText(locale, 'remove')}
            onClick={() => void onRemoveMember(member.userId ?? member.id)}
          >
            <PersonRemoveOutlined fontSize="inherit" />
          </button>
        )}
      </div>
    </li>
  );
}

/** The people of a conversation, in the given order, with the actions the current user has on each. */
export function MemberList({
  members,
  presenceStatuses,
  presenceHydrated,
  ...row
}: SharedRowProps & {
  members: ChatUserSummary[];
  presenceStatuses: Map<string, PresenceStatus>;
  presenceHydrated: boolean;
}) {
  return (
    <ul className="chat-member-list">
      {members.map((member, index) => (
        <MemberRow
          key={`${member.id}-${member.username}-${index}`}
          member={member}
          status={resolvePresence(presenceStatuses, member.username, presenceHydrated)}
          {...row}
        />
      ))}
    </ul>
  );
}
