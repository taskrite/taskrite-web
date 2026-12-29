import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { applyChatReactionUpdate, updateConversationBucket } from '../reactionState';
import type { ChatMessage } from '@/features/group-chat/types';
const event = { messageId: '1', emoji: 'like', username: 'alice', action: 'add' as const };
const makeMessages = (count: number): ChatMessage[] =>
  Array.from({ length: count }, (_, i) => ({
    id: String(i + 1),
    groupId: 7,
    username: 'bob',
    message: 'synthetic',
    sentAt: '2026-10-23T10:00:00Z',
    isRead: false,
  }));

test.each([100, 1000, 5000])('reaction replay preserves membership and state references for %i messages', count => {
  const original = makeMessages(count);
  const once = applyChatReactionUpdate(original, event, 'alice');
  const twice = applyChatReactionUpdate(once, event, 'alice');
  expect(twice).toBe(once);
  expect(twice[0].reactions).toEqual([{ emoji: 'like', count: 1, users: ['alice'], hasReacted: true }]);
  expect(original[0].reactions).toBeUndefined();
  expect(once[1]).toBe(original[1]);
  expect(once.map(message => message.id)).toEqual(original.map(message => message.id));
  expect(applyChatReactionUpdate(original, { ...event, messageId: 'missing' }, 'alice')).toBe(original);
  console.log(
    'WAVE2B_CHAT_AFTER',
    JSON.stringify({
      messages: count,
      replayedCount: twice[0].reactions![0].count,
      duplicatePreservesArray: true,
      missingPreservesArray: true,
    }),
  );
});

test('different users/emojis and repeated removals preserve own reaction and counts', () => {
  let messages = applyChatReactionUpdate(makeMessages(1), event, 'alice');
  messages = applyChatReactionUpdate(messages, { ...event, username: 'bob' }, 'alice');
  messages = applyChatReactionUpdate(messages, { ...event, emoji: 'heart', username: 'bob' }, 'alice');
  messages = applyChatReactionUpdate(messages, { ...event, action: 'remove' }, 'alice');
  expect(messages[0].reactions![0]).toEqual({ emoji: 'like', count: 1, users: ['bob'], hasReacted: false });
  expect(applyChatReactionUpdate(messages, { ...event, action: 'remove' }, 'alice')).toBe(messages);
  messages = applyChatReactionUpdate(messages, { ...event, username: 'bob', action: 'remove' }, 'alice');
  expect(messages[0].reactions).toEqual([{ emoji: 'heart', count: 1, users: ['bob'], hasReacted: false }]);
});

test('keeps bucket identity and other conversations unchanged for replayed events', () => {
  let commits = 0;
  const other = makeMessages(1);
  const wrapper = ({ children }: { children?: React.ReactNode }) => (
    <React.Profiler
      id="bucket"
      onRender={() => {
        commits++;
      }}
    >
      {children}
    </React.Profiler>
  );
  const { result } = renderHook(
    () => React.useState<Record<string, ChatMessage[]>>({ active: makeMessages(100), other }),
    { wrapper },
  );
  const deliver = () =>
    act(() =>
      result.current[1](prev =>
        updateConversationBucket(prev, 'active', messages => applyChatReactionUpdate(messages, event, 'alice')),
      ),
    );
  deliver();
  const afterAdd = result.current[0];
  deliver();
  expect(result.current[0]).toBe(afterAdd);
  expect(result.current[0].other).toBe(other);
  console.log(
    'WAVE2B_CHAT_PROFILER',
    JSON.stringify({ commits, scope: 'jsdom hook wrapper; React may commit a bailout render' }),
  );
});

test('two mounted consumers reconcile a duplicate independently', () => {
  const tabs = [makeMessages(1), makeMessages(1)].map(messages => applyChatReactionUpdate(messages, event, 'alice'));
  for (const messages of tabs) expect(applyChatReactionUpdate(messages, event, 'alice')).toBe(messages);
});
