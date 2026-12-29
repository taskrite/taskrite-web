import { translate, type Locale } from '@/i18n';
import { presenceStatusLabel, type PresenceStatus } from '../../utils/presence/presenceState';
import type { ChatGroup, ChatUserSummary } from '../../types';
import { personName } from './conversationNaming';

type PresenceView = {
  onlineUsers: Set<string>;
  hydrated: boolean;
  statusOf: (username?: string) => PresenceStatus;
};

export type ConversationSummary = {
  title: string;
  /** What kind of conversation it is, in words. */
  descriptor: string;
  statusText: string;
  hasPresence: boolean;
  /** The other person of a direct conversation. */
  directTarget: ChatUserSummary | undefined;
};

function groupStatusText(memberCount: number, onlineCount: number, hydrated: boolean, locale: Locale): string {
  if (!hydrated) return translate(locale, 'ui.groupChatPage.statusUnknown');
  if (onlineCount === 0) return translate(locale, 'ui.groupChatPage.noMembersOnlineRight');
  return translate(locale, 'auto.groupChat_membersOnline', { members: memberCount, count: onlineCount });
}

/** The name and presence line of a conversation, for its header, composer and details panel. */
export function summarizeConversation(
  group: ChatGroup,
  members: ChatUserSummary[],
  username: string,
  presence: PresenceView,
  locale: Locale,
): ConversationSummary {
  const directTarget = members.find(member => member.username !== username);
  if (group.isGroup) {
    const onlineCount = members.filter(member => presence.onlineUsers.has(member.username)).length;
    return {
      title: group.name,
      descriptor: translate(locale, 'ui.groupChatPage.teamChannel'),
      statusText: groupStatusText(members.length, onlineCount, presence.hydrated, locale),
      hasPresence: onlineCount > 0,
      directTarget,
    };
  }
  return {
    title: directTarget ? personName(directTarget) : group.name,
    descriptor: translate(locale, 'ui.groupChatPage.directConversation'),
    statusText: directTarget
      ? presenceStatusLabel(presence.statusOf(directTarget.username), locale)
      : translate(locale, 'ui.groupChatPage.conversationSelected'),
    hasPresence: Boolean(directTarget && presence.onlineUsers.has(directTarget.username)),
    directTarget,
  };
}
