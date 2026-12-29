import { confirmSentMessage, createOptimisticMessage, markSendFailed } from '../outgoingMessage';
import { buildMessage } from './builders';

const pending = createOptimisticMessage({
  idPrefix: 'temp',
  clientMessageId: 'uuid',
  groupId: 10,
  sender: { user: null, username: 'me' },
  text: 'hello',
  reply: { replyToMessageId: 3, replyToUsername: 'ada' },
});

test('an optimistic message is unconfirmed and carries its reply', () => {
  expect(pending).toMatchObject({
    id: 'temp-uuid',
    isTemp: true,
    deliveryStatus: 'sending',
    replyToMessageId: 3,
  });
});

describe('confirmSentMessage', () => {
  const saved = buildMessage({ id: '5', username: 'me' });

  test('replaces the optimistic message and keeps the reply the server left out', () => {
    const other = buildMessage({ id: '4' });
    const result = confirmSentMessage([pending, other], pending, saved);
    expect(result).toHaveLength(2);
    expect(result[0]).toBe(other);
    expect(result[1]).toMatchObject({
      id: '5',
      clientMessageId: 'uuid',
      isTemp: false,
      deliveryStatus: 'sent',
      replyToUsername: 'ada',
    });
  });

  test('keeps the read mark of a live copy that arrived first', () => {
    const result = confirmSentMessage([pending, { ...saved, isRead: true }], pending, saved);
    expect(result).toHaveLength(1);
    expect(result[0].isRead).toBe(true);
  });
});

test('only an unconfirmed message can fail', () => {
  const confirmed = buildMessage({ id: '5', clientMessageId: 'uuid' });
  const [failed, untouched] = markSendFailed([pending, confirmed], 'uuid');
  expect(failed.deliveryStatus).toBe('failed');
  expect(untouched).toBe(confirmed);
});
