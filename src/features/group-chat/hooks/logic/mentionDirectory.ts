import type { ChatUserSummary } from '../../types';
import { personName } from './conversationNaming';

export type MentionDirectory = Map<string, { username: string; displayName: string }>;

/** People by lower-case username, to show @username as the person's name. Later entries win. */
export function buildMentionDirectory(people: ChatUserSummary[]): MentionDirectory {
  const directory: MentionDirectory = new Map();
  people.forEach(person => {
    if (!person?.username) return;
    directory.set(person.username.toLowerCase(), { username: person.username, displayName: personName(person) });
  });
  return directory;
}
