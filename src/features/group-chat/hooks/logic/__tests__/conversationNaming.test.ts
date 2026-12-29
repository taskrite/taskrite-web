import { conversationLabel, describeTypingUsers, directPartner, groupNameFromPeople } from '../conversationNaming';
import { buildGroup, buildPerson } from './builders';

test('a group is named after three people and the number of the others', () => {
  const people = [
    buildPerson('a', { name: 'Ada' }),
    buildPerson('b', { name: ' ' }),
    buildPerson('c', { name: 'Can' }),
    buildPerson('d', { name: 'Deniz' }),
  ];
  expect(groupNameFromPeople(people)).toBe('Ada, b, Can +1');
  expect(groupNameFromPeople(people.slice(0, 2))).toBe('Ada, b');
});

describe('direct conversations', () => {
  const direct = buildGroup(1, { isGroup: false, name: 'raw', users: [buildPerson('me'), buildPerson('ada')] });
  const directory = [buildPerson('ada', { name: 'Ada', surname: 'Kaya' })];

  test('the partner has the details of the directory', () => {
    expect(directPartner(direct, 'me', directory)).toBe(directory[0]);
    expect(directPartner(direct, 'me', [])?.username).toBe('ada');
  });

  test('are labelled with the partner, or with the stored name when nobody else is in them', () => {
    expect(conversationLabel(direct, 'me', directory)).toBe('Ada Kaya');
    expect(conversationLabel(buildGroup(2, { isGroup: false, name: 'raw', users: [] }), 'me', directory)).toBe('raw');
  });
});

test('channels are labelled with a hash', () => {
  expect(conversationLabel(buildGroup(3, { name: 'ops' }), 'me', [])).toBe('# ops');
});

test('typing users leave out the reader and take the first source that knows them', () => {
  const result = describeTypingUsers(new Set(['me', 'ada', 'ghost']), 'me', [
    buildPerson('ada', { name: 'Ada', avatarUrl: 'first.png' }),
    buildPerson('ada', { name: 'Other' }),
  ]);
  expect(result).toEqual([
    { username: 'ada', displayName: 'Ada', avatarUrl: 'first.png' },
    { username: 'ghost', displayName: 'ghost', avatarUrl: undefined },
  ]);
});
