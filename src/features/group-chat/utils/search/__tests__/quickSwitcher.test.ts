import type { ChatUserSummary } from '../../../types';
import type { ChatSearchResult } from '../chatServerSearch';
import { findPeople } from '../peopleSearch';
import { quickSwitcherSections } from '../quickSwitcher';

const person = (id: number, username: string, name?: string): ChatUserSummary => ({ id, username, name });
const people = [person(1, 'ayse', 'Ayşe'), person(2, 'irem', 'İrem'), person(1, 'ayse', 'Copy')];
const result = (id: string, kind: ChatSearchResult['kind']) =>
  ({ id, kind, message: `text ${id}` }) as ChatSearchResult;
const sources = {
  needle: '',
  locale: 'tr',
  conversations: Array.from({ length: 12 }, (_, id) => ({ group: { id, name: `g${id}` }, label: `# Ekip ${id}` })),
  people,
  found: [] as ChatSearchResult[],
  formatPreview: (text: string) => text.toUpperCase(),
};

test('without a query only the first conversations are offered', () => {
  const sections = quickSwitcherSections(sources);
  expect(sections.map(section => section.key)).toEqual(['conversations']);
  expect(sections[0].items).toHaveLength(8);
});

test('a query is matched against names, and server hits are split into messages and files', () => {
  const found = [result('1', 'message'), result('2', 'file'), result('3', 'task')];
  const sections = quickSwitcherSections({ ...sources, needle: 'irem', found });
  expect(sections.map(({ key, items }) => [key, items.map(item => item.key)])).toEqual([
    ['people', ['p-irem']],
    ['messages', ['m-1', 'm-3']],
    ['files', ['f-2']],
  ]);
  expect(sections[1].items[0].label).toBe('TEXT 1');
});

test('people are found once, by name or username, up to the limit', () => {
  expect(findPeople(people, '', 'tr', 5).map(found => found.name)).toEqual(['Ayşe', 'İrem']);
  expect(findPeople(people, ' İR ', 'tr', 5).map(found => found.username)).toEqual(['irem']);
  expect(findPeople(people, '', 'tr', 1)).toHaveLength(1);
});
