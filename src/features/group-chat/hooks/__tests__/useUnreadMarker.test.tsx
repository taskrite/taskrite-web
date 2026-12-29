import { renderHook } from '@testing-library/react';
import { useUnreadMarker } from '../useUnreadMarker';

type Message = { id: string; groupId: number; mine?: boolean };
const isOwn = (message: Message) => Boolean(message.mine);
const thread = (groupId: number): Message[] => [
  { id: `${groupId}-1`, groupId },
  { id: `${groupId}-2`, groupId, mine: true },
  { id: `${groupId}-3`, groupId },
  { id: `${groupId}-4`, groupId },
  { id: `${groupId}-5`, groupId, mine: true },
];

test('the line sits before the oldest message that was unread when the conversation opened, and stays while it is read', () => {
  let props = { groupId: 7, unreadCount: 2, messages: [] as Message[], loading: true, isOwn };
  const { result, rerender } = renderHook(() => useUnreadMarker(props));
  expect(result.current).toBeNull();
  props = { ...props, messages: thread(7), loading: false };
  rerender();
  expect(result.current).toBe('7-3');
  props = { ...props, unreadCount: 0 };
  rerender();
  expect(result.current).toBe('7-3');
});

test('no line without unread messages, and a new conversation gets its own snapshot', () => {
  let props = { groupId: 7, unreadCount: 0, messages: thread(7), loading: false, isOwn };
  const { result, rerender } = renderHook(() => useUnreadMarker(props));
  expect(result.current).toBeNull();
  props = { groupId: 8, unreadCount: 1, messages: thread(7), loading: true, isOwn };
  rerender();
  expect(result.current).toBeNull();
  props = { ...props, messages: thread(8), loading: false };
  rerender();
  expect(result.current).toBe('8-4');
});

test('more unread than loaded marks the first loaded incoming message', () => {
  const props = { groupId: 7, unreadCount: 10, messages: thread(7), loading: false, isOwn };
  const { result } = renderHook(() => useUnreadMarker(props));
  expect(result.current).toBe('7-1');
});
