import type { ChatGroup, ChatUserSummary } from '../../types';
import { displayNameOf } from '../chatUserUtils';
import type { ChatSearchResult } from './chatServerSearch';
import { matchesPerson } from './peopleSearch';

const PER_SECTION = 4;

export type QuickSwitcherItem =
  | { kind: 'conversation'; key: string; group: ChatGroup; label: string }
  | { kind: 'person'; key: string; person: ChatUserSummary; label: string }
  | { kind: 'message' | 'file'; key: string; result: ChatSearchResult; label: string };

export type QuickSwitcherSection = {
  key: 'conversations' | 'people' | 'messages' | 'files';
  items: QuickSwitcherItem[];
};

type Sources = {
  /** Trimmed and in lower case; without one only conversations are offered. */
  needle: string;
  locale: string;
  conversations: { group: ChatGroup; label: string }[];
  people: ChatUserSummary[];
  /** Message and file hits of the server for the same query. */
  found: ChatSearchResult[];
  formatPreview: (text: string) => string;
};

/** What the quick switcher offers for a query, grouped by kind; empty groups are left out. */
export function quickSwitcherSections({
  needle,
  locale,
  conversations,
  people,
  found,
  formatPreview,
}: Sources): QuickSwitcherSection[] {
  const conversationItems = conversations
    .filter(({ label }) => !needle || label.toLocaleLowerCase(locale).includes(needle))
    .slice(0, PER_SECTION * 2)
    .map(({ group, label }): QuickSwitcherItem => ({ kind: 'conversation', key: `c-${group.id}`, group, label }));
  const personItems = (needle ? people : [])
    .filter(person => matchesPerson(person, needle, locale))
    .slice(0, PER_SECTION)
    .map((person): QuickSwitcherItem => ({
      kind: 'person',
      key: `p-${person.username}`,
      person,
      label: displayNameOf(person),
    }));
  const resultItems = (kind: 'message' | 'file', keyPrefix: string) =>
    found
      .filter(result => (result.kind === 'file') === (kind === 'file'))
      .slice(0, PER_SECTION)
      .map((result): QuickSwitcherItem => ({
        kind,
        key: `${keyPrefix}-${result.id}`,
        result,
        label: formatPreview(result.message),
      }));
  const sections: QuickSwitcherSection[] = [
    { key: 'conversations', items: conversationItems },
    { key: 'people', items: personItems },
    { key: 'messages', items: resultItems('message', 'm') },
    { key: 'files', items: resultItems('file', 'f') },
  ];
  return sections.filter(section => section.items.length > 0);
}
