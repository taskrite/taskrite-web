import { collectThreadReplies, groupRepliesByParent } from '../messageThreads';
import { buildMessage } from './builders';

const at = (id: string, minute: number, replyToMessageId?: number) =>
  buildMessage({ id, sentAt: `2026-06-10T09:0${minute}:00.000Z`, replyToMessageId });

test('a thread holds direct and nested replies, oldest first', () => {
  const byParent = groupRepliesByParent([at('4', 4, 1), at('3', 3, 2), at('2', 2, 1), at('1', 1), at('9', 5)]);
  expect(byParent.get('1')?.map(message => message.id)).toEqual(['2', '4']);
  expect(collectThreadReplies('1', byParent).map(message => message.id)).toEqual(['2', '3', '4']);
});

test('messages that reply to each other do not loop', () => {
  const byParent = groupRepliesByParent([at('1', 1, 2), at('2', 2, 1)]);
  expect(collectThreadReplies('1', byParent).map(message => message.id)).toEqual(['2']);
});
