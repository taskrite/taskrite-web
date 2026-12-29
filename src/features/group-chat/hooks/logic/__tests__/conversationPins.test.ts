import { localPinsStorageKey, nextPinOrder, readLocalPins, writeLocalPins } from '../conversationPins';
import { buildGroup } from './builders';

const KEY = 'taskrite-chat-pins:7:ada';

beforeEach(() => window.localStorage.clear());

test('there is no storage key without a product or a user', () => {
  expect(localPinsStorageKey(7, 'ada')).toBe(KEY);
  expect(localPinsStorageKey(undefined, 'ada')).toBeNull();
  expect(localPinsStorageKey(7, '')).toBeNull();
});

test('stored pins come back in their order', () => {
  writeLocalPins(KEY, [
    buildGroup(1, { isPinned: true, pinOrder: 2 }),
    buildGroup(2),
    buildGroup(3, { isPinned: true, pinOrder: 1 }),
  ]);
  expect(readLocalPins(KEY)).toEqual([
    { id: 3, isPinned: true, pinOrder: 1 },
    { id: 1, isPinned: true, pinOrder: 2 },
  ]);
});

test('damaged storage and a missing key read as no pins', () => {
  window.localStorage.setItem(KEY, '{broken');
  expect(readLocalPins(KEY)).toEqual([]);
  expect(readLocalPins(null)).toEqual([]);
});

test('a new pin goes after the highest pinned order', () => {
  expect(nextPinOrder([])).toBe(1);
  expect(
    nextPinOrder([buildGroup(1, { isPinned: true, pinOrder: 4 }), buildGroup(2, { isPinned: false, pinOrder: 9 })]),
  ).toBe(5);
});
