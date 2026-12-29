import type { ChatUserSummary } from '../../types';
import { displayNameOf } from '../chatUserUtils';

const uniqueByUsername = (people: ChatUserSummary[]) =>
  people.filter((person, index) => people.findIndex(other => other.username === person.username) === index);

/** Whether the name or the username contains the needle, which must already be trimmed and in lower case. */
export const matchesPerson = (person: ChatUserSummary, needle: string, locale: string) =>
  !needle ||
  displayNameOf(person).toLocaleLowerCase(locale).includes(needle) ||
  person.username.toLocaleLowerCase(locale).includes(needle);

export function findPeople(people: ChatUserSummary[], query: string, locale: string, limit: number): ChatUserSummary[] {
  const needle = query.trim().toLocaleLowerCase(locale);
  return uniqueByUsername(people)
    .filter(person => matchesPerson(person, needle, locale))
    .slice(0, limit);
}
