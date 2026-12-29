import { buildChatDisplayName } from '../../utils/chatUserUtils';
import type { TypingParticipant } from '../../components/presence/TypingIndicator';
import type { ChatGroup, ChatUserSummary } from '../../types';

const NAMES_IN_GROUP_NAME = 3;

type Person = Pick<ChatUserSummary, 'username' | 'name' | 'surname' | 'avatarUrl'>;

export const personName = (person: Pick<Person, 'username' | 'name' | 'surname'>): string =>
  buildChatDisplayName(person.name, person.surname, person.username);

/** A group started from the direct tab is named after its first people: "Ada, Bora, Can +2". */
export function groupNameFromPeople(people: ChatUserSummary[]): string {
  const firstNames = people.map(person => person.name?.trim() || person.username);
  const shown = firstNames.slice(0, NAMES_IN_GROUP_NAME).join(', ');
  const hidden = firstNames.length - NAMES_IN_GROUP_NAME;
  return hidden > 0 ? `${shown} +${hidden}` : shown;
}

/** The other person of a direct conversation, with the directory's details when it knows them. */
export function directPartner(group: ChatGroup, username: string, people: ChatUserSummary[]): Person | null {
  const partner = (group.users ?? []).find(member => member.username !== username);
  if (!partner) return null;
  return people.find(person => person.username === partner.username) ?? partner;
}

export function conversationLabel(group: ChatGroup, username: string, people: ChatUserSummary[]): string {
  if (group.isGroup) return `# ${group.name}`;
  const partner = directPartner(group, username, people);
  return partner ? personName(partner) : group.name;
}

/** Who is typing, with the best name and picture the sources know, first source first. */
export function describeTypingUsers(
  typingUsers: Set<string>,
  username: string,
  sources: Array<Person & { profileImageUrl?: unknown }>,
): TypingParticipant[] {
  return Array.from(typingUsers)
    .filter(typingUsername => typingUsername !== username)
    .map(typingUsername => {
      const person = sources.find(candidate => candidate.username === typingUsername);
      if (!person) return { username: typingUsername, displayName: typingUsername, avatarUrl: undefined };
      const picture = typeof person.avatarUrl === 'string' ? person.avatarUrl : person.profileImageUrl;
      return {
        username: typingUsername,
        displayName: personName(person),
        avatarUrl: typeof picture === 'string' ? picture : undefined,
      };
    });
}
